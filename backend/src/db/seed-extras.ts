import { addDays, todayIsoDate } from '../lib/dates.js';
import { type Db, type Queryable, withTransaction } from './pool.js';
import { APPLICATIONS } from './seed-activity.js';
import { type SeedDateFn, seedShifter } from './seed-dates.js';
import { applicationId, companyId, projectId, userId } from './seed-ids.js';
import { USERS } from './seed-people.js';
import {
  DISCOVERABLE,
  DISCOVERABLE_SINCE,
  INVITATIONS,
  invitationId,
  messageId,
  notificationId,
  type SeedThread,
  SHORTLIST,
  THREADS,
  V002_NOTIFICATIONS,
  V002_SEED_RUN,
  type SeedNotificationRef,
} from './seed-v002.js';

/**
 * v0.0.2 demo extras (data in seed-v002.ts). Runs at the end of every fresh seed, and once on an already
 * seeded development database (db:setup), guarded by the seed_runs('v002') marker. It only touches demo
 * rows (seed ids): every insert re-checks the real state first, so it never contradicts what real people
 * did since the base seed (applied, declined, blocked, went private, already messaging).
 */

export interface SeedV002Counts {
  readonly demoUsers: number;
  readonly discoverable: number;
  readonly acceptedBackfill: number;
  readonly events: number;
  readonly invitations: number;
  readonly shortlist: number;
  readonly messages: number;
  readonly notifications: number;
}

export type SeedV002Outcome =
  | { readonly ran: true; readonly counts: SeedV002Counts }
  | { readonly ran: false; readonly reason: 'already-ran' | 'no-demo-data' };

const DEMO_USER_IDS: readonly string[] = USERS.map((user) => userId(user.key));
const DEMO_APPLICATION_IDS: readonly string[] = APPLICATIONS.map((application) => applicationId(application.key));
const INVITATION_TTL_DAYS = 14;

/** A company can reach a student: not blocked, and discoverable-and-public or related (non-withdrawn application). */
const REACHABLE = `
  NOT EXISTS (SELECT 1 FROM company_blocks b WHERE b.company_id = c.id AND b.student_id = u.id)
  AND EXISTS (
    SELECT 1 FROM student_profiles sp
    WHERE sp.user_id = u.id
      AND ((sp.is_discoverable AND sp.profile_visibility = 'public')
           OR EXISTS (SELECT 1 FROM applications ra JOIN projects rp ON rp.id = ra.project_id
                      WHERE ra.student_id = u.id AND rp.company_id = c.id AND ra.status <> 'withdrawn')))`;

async function claimRun(q: Queryable): Promise<SeedV002Outcome | null> {
  const demo = await q.query<{ found: boolean }>('SELECT EXISTS (SELECT 1 FROM users WHERE id = $1) AS found', [userId('sarah')]);
  if (demo.rows[0]?.found !== true) return { ran: false, reason: 'no-demo-data' };
  const claimed = await q.query('INSERT INTO seed_runs (name) VALUES ($1) ON CONFLICT (name) DO NOTHING RETURNING name', [V002_SEED_RUN]);
  return (claimed.rowCount ?? 0) === 0 ? { ran: false, reason: 'already-ran' } : null;
}

async function markDemoUsers(q: Queryable): Promise<number> {
  const result = await q.query('UPDATE users SET is_demo = true WHERE id = ANY($1::uuid[]) AND NOT is_demo', [DEMO_USER_IDS]);
  return result.rowCount ?? 0;
}

/** Opts the demo students in, unless they ever set their own visibility (discoverable_at) or went private. */
async function makeDiscoverable(q: Queryable, date: SeedDateFn): Promise<number> {
  let updated = 0;
  for (const entry of DISCOVERABLE) {
    const result = await q.query(
      `UPDATE student_profiles
       SET is_discoverable = true, discoverable_at = $2, weekly_hours = $3, available_from = $4
       WHERE user_id = $1 AND discoverable_at IS NULL AND profile_visibility = 'public'`,
      [userId(entry.studentKey), date(DISCOVERABLE_SINCE), entry.weeklyHours, entry.availableFrom ? date(entry.availableFrom) : null],
    );
    updated += result.rowCount ?? 0;
  }
  return updated;
}

/** Same backfill as migration 008, for demo applications seeded after it ran (no-op on the live database). */
async function backfillWorkflow(q: Queryable): Promise<{ readonly accepted: number; readonly events: number }> {
  const accepted = await q.query(
    `UPDATE applications a
     SET accepted_at = a.updated_at, due_date = a.updated_at::date + p.duration_weeks * 7
     FROM projects p
     WHERE p.id = a.project_id AND a.id = ANY($1::uuid[]) AND a.status = 'in_progress' AND a.accepted_at IS NULL`,
    [DEMO_APPLICATION_IDS],
  );
  const events = await q.query(
    `WITH targets AS (
       SELECT a.id, a.student_id, a.status, a.created_at, a.updated_at, a.accepted_at, c.owner_id
       FROM applications a
       JOIN projects p ON p.id = a.project_id
       JOIN companies c ON c.id = p.company_id
       WHERE a.id = ANY($1::uuid[]) AND NOT EXISTS (SELECT 1 FROM application_events e WHERE e.application_id = a.id)
     )
     INSERT INTO application_events (application_id, actor_id, actor_role, type, created_at)
     SELECT id, student_id, 'student', 'applied', created_at FROM targets
     UNION ALL
     SELECT id, owner_id, 'company', 'accepted', accepted_at FROM targets WHERE status = 'in_progress' AND accepted_at IS NOT NULL
     UNION ALL
     SELECT t.id, t.student_id, 'student', 'submitted', s.submitted_at FROM targets t JOIN submissions s ON s.application_id = t.id
     UNION ALL
     SELECT t.id, t.owner_id, 'company', 'reviewed', r.created_at FROM targets t JOIN reviews r ON r.application_id = t.id
     UNION ALL
     SELECT id, CASE WHEN status = 'withdrawn' THEN student_id ELSE owner_id END,
            CASE WHEN status = 'withdrawn' THEN 'student' ELSE 'company' END, status, updated_at
     FROM targets WHERE status IN ('declined', 'withdrawn')`,
    [DEMO_APPLICATION_IDS],
  );
  return { accepted: accepted.rowCount ?? 0, events: events.rowCount ?? 0 };
}

/** Returns the keys of the invitations that were inserted. */
async function insertInvitations(q: Queryable, date: SeedDateFn, today: string): Promise<ReadonlySet<string>> {
  const inserted = new Set<string>();
  for (const invitation of INVITATIONS) {
    const createdAt = date(invitation.createdAt);
    const result = await q.query(
      `INSERT INTO project_invitations (id, project_id, student_id, invited_by, message, status, decline_reason, expires_on,
                                        created_at, responded_at)
       SELECT $1, p.id, u.id, c.owner_id, $4, $5, $6, $7, $8, $9
       FROM projects p
       JOIN companies c ON c.id = p.company_id
       JOIN users u ON u.id = $3 AND u.role = 'student'
       WHERE p.id = $2
         AND c.owner_id IS NOT NULL
         AND ($5 <> 'pending' OR (p.status = 'open' AND p.deadline >= $10::date))
         AND NOT EXISTS (SELECT 1 FROM applications a WHERE a.project_id = p.id AND a.student_id = u.id)
         AND ${REACHABLE}
       ON CONFLICT DO NOTHING`,
      [
        invitationId(invitation.key),
        projectId(invitation.projectKey),
        userId(invitation.studentKey),
        invitation.message,
        invitation.status,
        invitation.declineReason,
        addDays(todayIsoDate(new Date(createdAt)), INVITATION_TTL_DAYS),
        createdAt,
        invitation.respondedAt ? date(invitation.respondedAt) : null,
        today,
      ],
    );
    if ((result.rowCount ?? 0) > 0) inserted.add(invitation.key);
  }
  return inserted;
}

async function insertShortlist(q: Queryable, date: SeedDateFn): Promise<number> {
  let inserted = 0;
  for (const entry of SHORTLIST) {
    const result = await q.query(
      `INSERT INTO company_shortlist (company_id, student_id, note, tags, added_by, created_at, updated_at)
       SELECT c.id, u.id, $3, $4, c.owner_id, $5, $5
       FROM companies c
       JOIN users u ON u.id = $2 AND u.role = 'student'
       WHERE c.id = $1 AND ${REACHABLE}
       ON CONFLICT DO NOTHING`,
      [companyId(entry.companyKey), userId(entry.studentKey), entry.note, [...entry.tags], date(entry.createdAt)],
    );
    inserted += result.rowCount ?? 0;
  }
  return inserted;
}

interface ThreadParties {
  readonly studentId: string;
  readonly ownerId: string;
}

/** A thread is seeded only while the application is open, unblocked, owned, and nobody has written in it yet. */
async function threadParties(q: Queryable, thread: SeedThread): Promise<ThreadParties | null> {
  const { rows } = await q.query<{ student_id: string; owner_id: string }>(
    `SELECT a.student_id, c.owner_id
     FROM applications a
     JOIN projects p ON p.id = a.project_id
     JOIN companies c ON c.id = p.company_id
     WHERE a.id = $1
       AND a.status IN ('applied', 'in_progress')
       AND c.owner_id IS NOT NULL
       AND NOT EXISTS (SELECT 1 FROM company_blocks b WHERE b.company_id = c.id AND b.student_id = a.student_id)
       AND NOT EXISTS (SELECT 1 FROM application_messages m WHERE m.application_id = a.id)`,
    [applicationId(thread.applicationKey)],
  );
  const row = rows[0];
  return row ? { studentId: row.student_id, ownerId: row.owner_id } : null;
}

async function insertThread(q: Queryable, thread: SeedThread, parties: ThreadParties, date: SeedDateFn): Promise<number> {
  const appId = applicationId(thread.applicationKey);
  for (const [index, message] of thread.messages.entries()) {
    await q.query(
      `INSERT INTO application_messages (id, application_id, sender_id, sender_role, body, created_at)
       VALUES ($1, $2, $3, $4, $5, $6) ON CONFLICT DO NOTHING`,
      [
        messageId(thread.applicationKey, index),
        appId,
        message.from === 'student' ? parties.studentId : parties.ownerId,
        message.from,
        message.body,
        date(message.createdAt),
      ],
    );
  }
  const reads = [
    ['student', thread.studentReadAt],
    ['company', thread.companyReadAt],
  ] as const;
  for (const [role, readAt] of reads) {
    if (!readAt) continue;
    await q.query(
      `INSERT INTO application_thread_reads (application_id, reader_role, last_read_at) VALUES ($1, $2, $3)
       ON CONFLICT (application_id, reader_role) DO NOTHING`,
      [appId, role, date(readAt)],
    );
  }
  return thread.messages.length;
}

/** Returns the message count and the application keys whose thread was seeded. */
async function insertThreads(q: Queryable, date: SeedDateFn): Promise<{ readonly messages: number; readonly threads: ReadonlySet<string> }> {
  const threads = new Set<string>();
  let messages = 0;
  for (const thread of THREADS) {
    const parties = await threadParties(q, thread);
    if (!parties) continue;
    messages += await insertThread(q, thread, parties, date);
    threads.add(thread.applicationKey);
  }
  return { messages, threads };
}

function refId(ref: SeedNotificationRef): string {
  return ref.kind === 'invitation' ? invitationId(ref.invitationKey) : applicationId(ref.applicationKey);
}

function refSeeded(ref: SeedNotificationRef, invitations: ReadonlySet<string>, threads: ReadonlySet<string>): boolean {
  return ref.kind === 'invitation' ? invitations.has(ref.invitationKey) : threads.has(ref.applicationKey);
}

/** Notifications only for the invitations and threads that were actually seeded. */
async function insertNotifications(
  q: Queryable,
  date: SeedDateFn,
  invitations: ReadonlySet<string>,
  threads: ReadonlySet<string>,
): Promise<number> {
  let inserted = 0;
  for (const notification of V002_NOTIFICATIONS.filter((entry) => refSeeded(entry.ref, invitations, threads))) {
    const result = await q.query(
      `INSERT INTO notifications (id, user_id, message, link, kind, ref_id, read_at, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8) ON CONFLICT DO NOTHING`,
      [
        notificationId(notification.key),
        userId(notification.userKey),
        notification.message,
        notification.link,
        notification.ref.kind,
        refId(notification.ref),
        notification.readAt ? date(notification.readAt) : null,
        date(notification.createdAt),
      ],
    );
    inserted += result.rowCount ?? 0;
  }
  return inserted;
}

/** Applies the extras on an open transaction (used by seedDatabase and seedV002). */
export async function applySeedV002(q: Queryable, today: string = todayIsoDate()): Promise<SeedV002Outcome> {
  const skipped = await claimRun(q);
  if (skipped) return skipped;
  const date = seedShifter(today);
  const demoUsers = await markDemoUsers(q);
  const discoverable = await makeDiscoverable(q, date);
  const workflow = await backfillWorkflow(q);
  const invitations = await insertInvitations(q, date, today);
  const shortlist = await insertShortlist(q, date);
  const threads = await insertThreads(q, date);
  const notifications = await insertNotifications(q, date, invitations, threads.threads);
  return {
    ran: true,
    counts: {
      demoUsers,
      discoverable,
      acceptedBackfill: workflow.accepted,
      events: workflow.events,
      invitations: invitations.size,
      shortlist,
      messages: threads.messages,
      notifications,
    },
  };
}

/** `db:setup` on an already seeded, non-production database: applies the extras once, in one transaction. */
export async function seedV002(db: Db, today: string = todayIsoDate()): Promise<SeedV002Outcome> {
  return withTransaction(db, (client) => applySeedV002(client, today));
}
