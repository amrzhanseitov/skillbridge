import type { Db, Queryable } from '../../db/pool.js';
import { withTransaction } from '../../db/pool.js';
import { addDays } from '../../lib/dates.js';
import { conflict, notFound } from '../../lib/errors.js';
import { isUniqueViolation } from '../../lib/pg-errors.js';
import { companyIdOf } from '../../middleware/current-user.js';
import type { CompanyInvitation, CompanyInvitationList } from '../../types/api.js';
import { assertAcceptsApplications } from '../applications/application-rules.js';
import type { AuthUser } from '../auth/types.js';
import { createNotificationRepository, NOTIFICATION_KIND } from '../notifications/notification-repository.js';
import { PROJECT_NOT_FOUND } from '../projects/project-service.js';
import { canCompanyReach } from '../shared/privacy.js';
import {
  type ExistingInvitation,
  type InvitationRepository,
  type InvitingCompany,
  type InviteTarget,
  createInvitationRepository,
} from './invitation-repository.js';
import {
  findCompanyInvitation,
  listCompanyInvitations,
  listUnavailableProjects,
  loadQuota,
} from './invitation-queries.js';
import {
  INVITATION_NOT_FOUND,
  INVITATION_TTL_DAYS,
  MAX_REOPENS,
  messages,
  notices,
  RENOTIFY_AFTER_MS,
  STUDENT_NOT_FOUND,
} from './invitation-rules.js';
import type { CompanyInvitationQuery, InviteInput } from './invitation-schemas.js';

/** The company side of invitations: invite (or reopen), cancel, and the company-wide list with its quota. */

/** Re-reads after a write; a miss means the row vanished mid-request (an internal error, not a 404). */
function loaded<T>(value: T | null): T {
  if (value === null) throw new Error('Invitation could not be loaded after update');
  return value;
}

/** Check 6: a pending, declined or accepted invitation blocks a new one; cancelled/expired reopen once. */
function assertInvitable(existing: ExistingInvitation | null): void {
  if (!existing) return;
  if (existing.status === 'pending') throw conflict(messages.alreadyInvited);
  if (existing.status === 'declined') throw conflict(messages.declined);
  if (existing.status === 'accepted') throw conflict(messages.accepted);
  if (existing.reopenCount >= MAX_REOPENS) throw conflict(messages.reopenLimit);
}

/** Check 7: quotas are state limits (409, never 429). */
async function assertQuota(db: Queryable, companyId: string, today: string): Promise<void> {
  const quota = await loadQuota(db, companyId, today);
  if (quota.pending >= quota.limit) throw conflict(messages.pendingQuota(quota.limit));
  if (quota.dailyLimit !== null && quota.sentLast24h >= quota.dailyLimit) throw conflict(messages.dailyQuota(quota.dailyLimit));
}

interface InviteContext {
  readonly company: InvitingCompany;
  readonly project: InviteTarget;
}

/** Checks 1–5 (docs/api-contract.md, "Invite: checks, in this order"). */
async function checkInvite(
  db: Queryable,
  repo: InvitationRepository,
  companyId: string,
  projectId: string,
  studentId: string,
  today: string,
): Promise<InviteContext> {
  const company = await repo.lockCompany(companyId);
  const project = await repo.findOwnProject(projectId, companyId);
  if (!company || !project) throw notFound(PROJECT_NOT_FOUND);
  // Defensive invariant: a session's company is resolved through `owner_id`, so an ownerless company has no caller
  // over HTTP today; the check keeps the service safe for other callers (tested through the service directly).
  if (!company.ownerId) throw conflict(messages.ownerless);
  assertAcceptsApplications(project, today);
  if (!(await canCompanyReach(db, studentId, companyId))) throw notFound(STUDENT_NOT_FOUND);
  if (await repo.hasActiveApplication(project.id, studentId)) throw conflict(messages.alreadyApplied);
  return { company, project };
}

/** Notifies the student, unless they were already notified about this invitation in the last 7 days. */
async function notifyInvited(db: Queryable, invitationId: string, studentId: string, context: InviteContext): Promise<void> {
  const notifications = createNotificationRepository(db);
  const since = new Date(Date.now() - RENOTIFY_AFTER_MS);
  if (await notifications.wasNotifiedSince(studentId, NOTIFICATION_KIND.invitation, invitationId, since)) return;
  const notice = notices.invited({ companyName: context.company.name, projectTitle: context.project.title });
  await notifications.create({ userId: studentId, ...notice, kind: NOTIFICATION_KIND.invitation, refId: invitationId });
}

export async function invite(
  db: Db,
  caller: AuthUser,
  projectId: string,
  input: InviteInput,
  today: string,
): Promise<CompanyInvitation> {
  const companyId = companyIdOf(caller);
  const invitationId = await withTransaction(db, async (client) => {
    const repo = createInvitationRepository(client);
    const context = await checkInvite(client, repo, companyId, projectId, input.studentId, today);
    const existing = await repo.lockPair(context.project.id, input.studentId, today);
    assertInvitable(existing);
    await assertQuota(client, companyId, today);
    const fields = { invitedBy: caller.id, message: input.message, expiresOn: addDays(today, INVITATION_TTL_DAYS) };
    const id = existing?.id ?? (await repo.insert({ ...fields, projectId: context.project.id, studentId: input.studentId }));
    if (existing) await repo.reopen(existing.id, fields);
    await notifyInvited(client, id, input.studentId, context);
    return id;
  }).catch((err: unknown) => {
    // Backstop for two concurrent first invitations of one pair: the unique (project, student) index decides.
    if (isUniqueViolation(err)) throw conflict(messages.alreadyInvited);
    throw err;
  });
  return loaded(await findCompanyInvitation(db, invitationId, today));
}

export async function cancel(db: Db, caller: AuthUser, invitationId: string, today: string): Promise<CompanyInvitation> {
  const companyId = companyIdOf(caller);
  await withTransaction(db, async (client) => {
    const repo = createInvitationRepository(client);
    const invitation = await repo.lockById(invitationId, today);
    if (!invitation || invitation.companyId !== companyId) throw notFound(INVITATION_NOT_FOUND);
    if (invitation.status !== 'pending') throw conflict(messages.cancelOnlyPending);
    await repo.markCancelled(invitation.id);
  });
  return loaded(await findCompanyInvitation(db, invitationId, today));
}

export async function listForCompany(
  db: Db,
  caller: AuthUser,
  query: CompanyInvitationQuery,
  today: string,
): Promise<CompanyInvitationList> {
  const companyId = companyIdOf(caller);
  const items = await listCompanyInvitations(db, companyId, query, today);
  const quota = await loadQuota(db, companyId, today);
  const unavailableProjects = query.studentId ? await listUnavailableProjects(db, companyId, query.studentId, today) : [];
  return { items, quota, unavailableProjects };
}
