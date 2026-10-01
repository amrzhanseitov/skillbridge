import type { Db, DbClient, Queryable } from '../../db/pool.js';
import { withTransaction } from '../../db/pool.js';
import { dueDateFor } from '../../lib/dates.js';
import { conflict, notFound } from '../../lib/errors.js';
import { isUniqueViolation } from '../../lib/pg-errors.js';
import type { MyApplication, MyInvitationsFilter, StudentInvitation } from '../../types/api.js';
import { createApplicationRepository } from '../applications/application-repository.js';
import { assertAcceptsApplications } from '../applications/application-rules.js';
import { ALREADY_APPLIED, createOrReactivate } from '../applications/application-service.js';
import type { AuthUser } from '../auth/types.js';
import { createNotificationRepository, NOTIFICATION_KIND } from '../notifications/notification-repository.js';
import { recordEvent } from '../shared/events.js';
import { scoreMatch } from '../shared/match-rules.js';
import { loadTalentProfiles, type TalentProfile } from '../shared/talent-profiles.js';
import { createInvitationRepository, type LockedInvitation } from './invitation-repository.js';
import { findStudentInvitationRow, listStudentInvitationRows } from './invitation-queries.js';
import { INVITATION_NOT_FOUND, type InvitationNotice, messages, notices } from './invitation-rules.js';
import { type StudentInvitationRow, toStudentInvitation } from './invitation-rows.js';
import type { AcceptInvitationInput, DeclineInvitationInput } from './invitation-schemas.js';

/** The student side of invitations: the list with the student's fit, Accept & start, and Decline. */

function loaded<T>(value: T | null): T {
  if (value === null) throw new Error('Invitation could not be loaded after update');
  return value;
}

function withMatch(row: StudentInvitationRow, profile: TalentProfile | undefined): StudentInvitation {
  const match = scoreMatch(row.project_skills, profile?.skills ?? [], profile?.verified ?? []);
  return { ...toStudentInvitation(row), match };
}

async function profileOf(db: Queryable, studentId: string): Promise<TalentProfile | undefined> {
  return (await loadTalentProfiles(db, [studentId])).get(studentId);
}

export async function listMine(
  db: Db,
  student: AuthUser,
  filter: MyInvitationsFilter,
  today: string,
): Promise<StudentInvitation[]> {
  const rows = await listStudentInvitationRows(db, student.id, filter === 'pending', today);
  if (rows.length === 0) return [];
  const profile = await profileOf(db, student.id);
  return rows.map((row) => withMatch(row, profile));
}

async function findMine(db: Queryable, invitationId: string, studentId: string, today: string): Promise<StudentInvitation> {
  const row = loaded(await findStudentInvitationRow(db, invitationId, today));
  return withMatch(row, await profileOf(db, studentId));
}

/** Locks the caller's own open invitation: someone else's → 404, not pending or expired → 409. */
async function lockOpen(client: DbClient, student: AuthUser, invitationId: string, today: string): Promise<LockedInvitation> {
  const invitation = await createInvitationRepository(client).lockById(invitationId, today);
  if (!invitation || invitation.studentId !== student.id) throw notFound(INVITATION_NOT_FOUND);
  if (invitation.status !== 'pending') throw conflict(messages.notOpen);
  return invitation;
}

async function notifyOwner(client: DbClient, invitation: LockedInvitation, notice: InvitationNotice): Promise<void> {
  if (!invitation.companyOwnerId) return;
  await createNotificationRepository(client).create({
    userId: invitation.companyOwnerId,
    ...notice,
    kind: NOTIFICATION_KIND.invitation,
    refId: invitation.id,
  });
}

function ownerSubject(student: AuthUser, invitation: LockedInvitation) {
  return { studentName: student.fullName, projectId: invitation.projectId, projectTitle: invitation.projectTitle };
}

/** Accept & start, in one transaction (docs/api-contract.md, "Accept (one transaction)"). */
export async function accept(
  db: Db,
  student: AuthUser,
  invitationId: string,
  input: AcceptInvitationInput,
  today: string,
): Promise<MyApplication> {
  const applicationId = await withTransaction(db, async (client) => {
    const invitation = await lockOpen(client, student, invitationId, today);
    if (!invitation.companyOwnerId) throw conflict(messages.ownerless);
    const apps = createApplicationRepository(client);
    const target = await apps.findApplyTarget(invitation.projectId);
    if (!target) throw notFound(INVITATION_NOT_FOUND);
    assertAcceptsApplications(target, today);
    const id = await createOrReactivate(apps, target.id, student.id, input.motivation);
    await apps.markStarted(id, { source: 'invitation', dueDate: dueDateFor(today, target.durationWeeks) });
    await recordEvent(client, { applicationId: id, actorId: student.id, actorRole: 'student', type: 'invitation_accepted' });
    await createInvitationRepository(client).markAccepted(invitation.id, id);
    await notifyOwner(client, invitation, notices.accepted(ownerSubject(student, invitation)));
    return id;
  }).catch((err: unknown) => {
    // A concurrent normal apply won the unique (project, student) index.
    if (isUniqueViolation(err)) throw conflict(ALREADY_APPLIED);
    throw err;
  });
  return loaded(await createApplicationRepository(db).findMine(applicationId));
}

export async function decline(
  db: Db,
  student: AuthUser,
  invitationId: string,
  input: DeclineInvitationInput,
  today: string,
): Promise<StudentInvitation> {
  await withTransaction(db, async (client) => {
    const invitation = await lockOpen(client, student, invitationId, today);
    const repo = createInvitationRepository(client);
    await repo.markDeclined(invitation.id, input.reason ?? null);
    // A block is never disclosed: the owner gets the same notice either way.
    if (input.blockCompany) await repo.blockCompany(student.id, invitation.companyId);
    await notifyOwner(client, invitation, notices.declined(ownerSubject(student, invitation)));
  });
  return findMine(db, invitationId, student.id, today);
}
