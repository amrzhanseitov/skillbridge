import type { Db } from '../../db/pool.js';
import { withTransaction } from '../../db/pool.js';
import { conflict, notFound } from '../../lib/errors.js';
import { todayIsoDate } from '../../lib/dates.js';
import { isUniqueViolation } from '../../lib/pg-errors.js';
import type { ApplicationEvent, CompanyApplicant, MyApplication, MyApplicationsTab } from '../../types/api.js';
import type { AuthUser } from '../auth/types.js';
import { createNotificationRepository } from '../notifications/notification-repository.js';
import { PROJECT_NOT_FOUND } from '../projects/project-service.js';
import { listEvents, recordEvent } from '../shared/events.js';
import {
  accept,
  decline,
  endEngagement,
  leave,
  requestChanges,
  review,
  submit,
  withdraw,
} from './application-actions.js';
import { type ApplicationRepository, type ApplyTarget, createApplicationRepository } from './application-repository.js';
import {
  assertAcceptsApplications,
  INVITED_INSTEAD,
  MAX_PENDING_APPLICATIONS,
  notices,
  PENDING_APPLICATIONS_LIMIT,
  TAB_INCLUDES_LEFT,
  TAB_STATUSES,
} from './application-rules.js';
import type {
  ApplyInput,
  DeclineInput,
  EndEngagementInput,
  LeaveProjectInput,
  RequestChangesInput,
  ReviewInput,
  SubmissionInput,
} from './application-schemas.js';
import { APPLICATION_NOT_FOUND, loaded, ownerStudent, owningCompany, participant } from './application-workflow.js';

export { APPLICATION_NOT_FOUND } from './application-workflow.js';
export { INVITED_INSTEAD, PENDING_APPLICATIONS_LIMIT, REVISION_LIMIT_REACHED } from './application-rules.js';

/** 409 for a second application (and for accepting an invitation to a project the student already applied to). */
export const ALREADY_APPLIED = 'You have already applied to this project';

export interface ApplicationService {
  apply(student: AuthUser, projectId: string, input: ApplyInput): Promise<MyApplication>;
  listMine(student: AuthUser, tab: MyApplicationsTab): Promise<readonly MyApplication[]>;
  /** The owner student gets MyApplication, the owning company gets CompanyApplicant. */
  getForViewer(viewer: AuthUser, applicationId: string): Promise<MyApplication | CompanyApplicant>;
  withdraw(student: AuthUser, applicationId: string): Promise<MyApplication>;
  submit(student: AuthUser, applicationId: string, input: SubmissionInput): Promise<MyApplication>;
  accept(company: AuthUser, applicationId: string): Promise<CompanyApplicant>;
  /** v0.0.2: the reason is optional ('' = none); DeclineSchema defaults it for an empty body. */
  decline(company: AuthUser, applicationId: string, input: DeclineInput): Promise<CompanyApplicant>;
  review(company: AuthUser, applicationId: string, input: ReviewInput): Promise<CompanyApplicant>;
  requestChanges(company: AuthUser, applicationId: string, input: RequestChangesInput): Promise<CompanyApplicant>;
  endEngagement(company: AuthUser, applicationId: string, input: EndEngagementInput): Promise<CompanyApplicant>;
  leave(student: AuthUser, applicationId: string, input: LeaveProjectInput): Promise<MyApplication>;
  /** The timeline, oldest first; only for the owner student and the owning company. */
  listEvents(viewer: AuthUser, applicationId: string): Promise<readonly ApplicationEvent[]>;
}

/**
 * New application, or a withdrawn one turned back into `applied`; anything else already exists (409
 * `ALREADY_APPLIED`). Run it inside a transaction, after `findApplyTarget`. Also used by invitation accept.
 */
export async function createOrReactivate(
  apps: ApplicationRepository,
  projectId: string,
  studentId: string,
  motivation: string,
): Promise<string> {
  const existing = await apps.lockExisting(projectId, studentId);
  if (!existing) return apps.create(projectId, studentId, motivation);
  if (existing.status !== 'withdrawn') throw conflict(ALREADY_APPLIED);
  await apps.reactivate(existing.id, motivation);
  return existing.id;
}

/**
 * Apply checks after the project ones (docs/api-contract.md, "Apply"): an existing live application, then an open
 * invitation, then the pending-applications quota. The student row lock makes the quota race-free.
 */
async function assertMayApply(
  apps: ApplicationRepository,
  target: ApplyTarget,
  studentId: string,
  today: string,
): Promise<void> {
  await apps.lockStudent(studentId);
  const existing = await apps.lockExisting(target.id, studentId);
  if (existing && existing.status !== 'withdrawn') throw conflict(ALREADY_APPLIED);
  if (await apps.hasOpenInvitation(target.id, studentId, today)) throw conflict(INVITED_INSTEAD);
  if ((await apps.countPending(studentId)) >= MAX_PENDING_APPLICATIONS) throw conflict(PENDING_APPLICATIONS_LIMIT);
}

function apply(db: Db, student: AuthUser, projectId: string, input: ApplyInput): Promise<MyApplication> {
  return withTransaction(db, async (client) => {
    const apps = createApplicationRepository(client);
    const target = await apps.findApplyTarget(projectId);
    if (!target) throw notFound(PROJECT_NOT_FOUND);
    const today = todayIsoDate();
    assertAcceptsApplications(target, today);
    await assertMayApply(apps, target, student.id, today);
    const applicationId = await createOrReactivate(apps, target.id, student.id, input.motivation);
    await recordEvent(client, { applicationId, actorId: student.id, actorRole: 'student', type: 'applied' });
    if (target.companyOwnerId) {
      const notice = notices.applied({
        studentName: student.fullName,
        projectId: target.id,
        projectTitle: target.title,
        companyName: target.companyName,
      });
      await createNotificationRepository(client).create({ userId: target.companyOwnerId, ...notice });
    }
    return loaded(await apps.findMine(applicationId));
  }).catch((err: unknown) => {
    // Two concurrent first applications both pass the lookup; the unique (project, student) index decides.
    if (isUniqueViolation(err)) throw conflict(ALREADY_APPLIED);
    throw err;
  });
}

async function getForViewer(db: Db, viewer: AuthUser, applicationId: string): Promise<MyApplication | CompanyApplicant> {
  const apps = createApplicationRepository(db);
  const state = await apps.findState(applicationId, { lock: false });
  if (!state) throw notFound(APPLICATION_NOT_FOUND);
  if (viewer.role === 'student') {
    ownerStudent(viewer)(state);
    return loaded(await apps.findMine(applicationId));
  }
  owningCompany(viewer)(state);
  return loaded(await apps.findApplicant(applicationId));
}

async function eventsFor(db: Db, viewer: AuthUser, applicationId: string): Promise<readonly ApplicationEvent[]> {
  const state = await createApplicationRepository(db).findState(applicationId, { lock: false });
  if (!state) throw notFound(APPLICATION_NOT_FOUND);
  participant(viewer)(state);
  return listEvents(db, applicationId);
}

function listMine(db: Db, student: AuthUser, tab: MyApplicationsTab): Promise<readonly MyApplication[]> {
  return createApplicationRepository(db).listMine(student.id, TAB_STATUSES[tab], { includeLeft: TAB_INCLUDES_LEFT[tab] });
}

export function createApplicationService(db: Db): ApplicationService {
  return {
    apply: (student, projectId, input) => apply(db, student, projectId, input),
    listMine: (student, tab) => listMine(db, student, tab),
    getForViewer: (viewer, applicationId) => getForViewer(db, viewer, applicationId),
    withdraw: (student, applicationId) => withdraw(db, student, applicationId),
    submit: (student, applicationId, input) => submit(db, student, applicationId, input),
    accept: (company, applicationId) => accept(db, company, applicationId),
    decline: (company, applicationId, input) => decline(db, company, applicationId, input),
    review: (company, applicationId, input) => review(db, company, applicationId, input),
    requestChanges: (company, applicationId, input) => requestChanges(db, company, applicationId, input),
    endEngagement: (company, applicationId, input) => endEngagement(db, company, applicationId, input),
    leave: (student, applicationId, input) => leave(db, student, applicationId, input),
    listEvents: (viewer, applicationId) => eventsFor(db, viewer, applicationId),
  };
}
