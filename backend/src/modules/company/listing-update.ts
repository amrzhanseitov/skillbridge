import { type Db, type Queryable, withTransaction } from '../../db/pool.js';
import { todayIsoDate } from '../../lib/dates.js';
import { conflict, notFound } from '../../lib/errors.js';
import type { ProjectStatus } from '../../types/api.js';
import { type ApplicationState, createApplicationRepository } from '../applications/application-repository.js';
import { createNotificationRepository } from '../notifications/notification-repository.js';
import { PROJECT_NOT_FOUND } from '../projects/project-service.js';
import { recordEvents } from '../shared/events.js';

/**
 * PATCH /api/company/projects/:id (v0.0.2 listing hygiene): close or reopen a listing, move its deadline, and
 * optionally decline every pending applicant when it closes. Everything runs in one transaction with the project
 * row locked, so no application can slip in between the checks and the writes.
 */

/** `decision_reason` (and event note) of applications declined because their listing closed. */
export const LISTING_CLOSED_REASON = 'The company closed this listing';
export const REOPEN_NEEDS_DEADLINE = 'Set a new deadline before reopening this listing';

export interface ListingChanges {
  readonly status?: ProjectStatus;
  /** YYYY-MM-DD, already validated to be after today. */
  readonly deadline?: string;
  /** Only honoured together with `status: 'closed'` (the schema refuses anything else). */
  readonly declinePending?: boolean;
}

export interface ListingActor {
  readonly userId: string;
  readonly companyId: string;
}

interface ListingRow {
  readonly id: string;
  readonly deadline: string;
}

async function lockListing(db: Queryable, companyId: string, projectId: string): Promise<ListingRow | null> {
  const { rows } = await db.query<ListingRow>(
    `SELECT p.id, to_char(p.deadline, 'YYYY-MM-DD') AS deadline
     FROM projects p
     WHERE p.id = $1 AND p.company_id = $2
     FOR UPDATE`,
    [projectId, companyId],
  );
  return rows[0] ?? null;
}

/** Reopening needs an effective deadline (the new one, else the stored one) of today or later. */
export function assertCanReopen(changes: ListingChanges, storedDeadline: string, today: string): void {
  if (changes.status !== 'open') return;
  if ((changes.deadline ?? storedDeadline) < today) throw conflict(REOPEN_NEEDS_DEADLINE);
}

async function saveChanges(db: Queryable, projectId: string, changes: ListingChanges): Promise<void> {
  await db.query(
    `UPDATE projects
     SET status = COALESCE($2, status), deadline = COALESCE($3::date, deadline), updated_at = now()
     WHERE id = $1`,
    [projectId, changes.status ?? null, changes.deadline ?? null],
  );
}

function positionFilledNotice(state: ApplicationState): { readonly message: string; readonly link: string } {
  return {
    message: `${state.companyName} closed ${state.projectTitle}, the position has been filled`,
    link: '/my-projects?tab=all',
  };
}

/** Declines every `applied` application of the listing, with one event and one notification each. */
async function declinePendingApplicants(db: Queryable, actorId: string, projectId: string): Promise<void> {
  const declined = await createApplicationRepository(db).declineAllApplied(projectId, LISTING_CLOSED_REASON);
  await recordEvents(
    db,
    declined.map((state) => ({
      applicationId: state.id,
      actorId,
      actorRole: 'company' as const,
      type: 'declined' as const,
      note: LISTING_CLOSED_REASON,
    })),
  );
  await createNotificationRepository(db).createMany(
    declined.map((state) => ({ userId: state.studentId, ...positionFilledNotice(state) })),
  );
}

/** 404 unless the project belongs to the actor's company; 409 when reopening without a valid deadline. */
export function updateListing(db: Db, actor: ListingActor, projectId: string, changes: ListingChanges): Promise<void> {
  return withTransaction(db, async (client) => {
    const listing = await lockListing(client, actor.companyId, projectId);
    if (!listing) throw notFound(PROJECT_NOT_FOUND);
    assertCanReopen(changes, listing.deadline, todayIsoDate());
    await saveChanges(client, projectId, changes);
    if (changes.status === 'closed' && changes.declinePending === true) {
      await declinePendingApplicants(client, actor.userId, projectId);
    }
  });
}
