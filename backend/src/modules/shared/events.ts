import type { Queryable } from '../../db/pool.js';
import type { ApplicationEvent, ApplicationEventType, UserRole } from '../../types/api.js';

/**
 * The application audit trail (`application_events`): every workflow transition writes exactly one row, inside the
 * transaction that performs it. Notes are already-validated plain text (reasons, change requests); '' otherwise.
 */

export interface NewApplicationEvent {
  readonly applicationId: string;
  /** The user who acted; null for system actions. */
  readonly actorId: string | null;
  readonly actorRole: UserRole | null;
  readonly type: ApplicationEventType;
  readonly note?: string;
}

export async function recordEvent(db: Queryable, event: NewApplicationEvent): Promise<void> {
  await recordEvents(db, [event]);
}

/**
 * Several events in one statement (e.g. every application declined when a listing closes). `clock_timestamp()`,
 * unlike the transaction-wide `now()`, keeps events written in one transaction in the order they happened.
 */
export async function recordEvents(db: Queryable, events: readonly NewApplicationEvent[]): Promise<void> {
  if (events.length === 0) return;
  await db.query(
    `INSERT INTO application_events (application_id, actor_id, actor_role, type, note, created_at)
     SELECT e.application_id, e.actor_id, e.actor_role, e.type, e.note, clock_timestamp()
     FROM unnest($1::uuid[], $2::uuid[], $3::text[], $4::text[], $5::text[])
       AS e(application_id, actor_id, actor_role, type, note)`,
    [
      events.map((event) => event.applicationId),
      events.map((event) => event.actorId),
      events.map((event) => event.actorRole),
      events.map((event) => event.type),
      events.map((event) => event.note ?? ''),
    ],
  );
}

interface EventRow {
  readonly id: string;
  readonly type: ApplicationEventType;
  readonly note: string;
  readonly actor_role: UserRole | null;
  readonly created_at: Date;
}

/** The timeline of one application, oldest first. */
export async function listEvents(db: Queryable, applicationId: string): Promise<ApplicationEvent[]> {
  const { rows } = await db.query<EventRow>(
    `SELECT id, type, note, actor_role, created_at FROM application_events
     WHERE application_id = $1 ORDER BY created_at ASC, id ASC`,
    [applicationId],
  );
  return rows.map((row) => ({
    id: row.id,
    type: row.type,
    note: row.note,
    actorRole: row.actor_role,
    createdAt: row.created_at.toISOString(),
  }));
}
