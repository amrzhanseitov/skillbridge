import type { Db } from '../src/db/pool.js';
import { addDays, todayIsoDate } from '../src/lib/dates.js';

/**
 * v0.0.2 row builders for tests (re-exported by `fixtures.ts`). They write straight to the database, for state the
 * API cannot create yet or would need many calls for. Times are relative to now so nothing expires by date.
 */

const INVITATION_TTL_DAYS = 14;

type Role = 'student' | 'company';

export interface DiscoverableOptions {
  /** Default 10; null = not specified. */
  readonly weeklyHours?: number | null;
  /** YYYY-MM-DD; default null (available now). */
  readonly availableFrom?: string | null;
}

/** Opts the student in to Talent search and invitations (public profile, `discoverable_at` set once). */
export async function makeDiscoverable(db: Db, studentId: string, options: DiscoverableOptions = {}): Promise<void> {
  await db.query(
    `INSERT INTO student_profiles (user_id, is_discoverable, discoverable_at, profile_visibility, weekly_hours, available_from)
     VALUES ($1, true, now(), 'public', $2, $3)
     ON CONFLICT (user_id) DO UPDATE SET
       is_discoverable = true, discoverable_at = COALESCE(student_profiles.discoverable_at, now()),
       profile_visibility = 'public', weekly_hours = EXCLUDED.weekly_hours, available_from = EXCLUDED.available_from`,
    [studentId, options.weeklyHours === undefined ? 10 : options.weeklyHours, options.availableFrom ?? null],
  );
}

export interface PrivacyOptions {
  /** 'private' also turns discoverability off, as the API does. */
  readonly profileVisibility?: 'public' | 'private';
  readonly showGpa?: boolean;
}

export async function setPrivacy(db: Db, studentId: string, options: PrivacyOptions): Promise<void> {
  await db.query('INSERT INTO student_profiles (user_id) VALUES ($1) ON CONFLICT (user_id) DO NOTHING', [studentId]);
  await db.query(
    `UPDATE student_profiles
     SET profile_visibility = COALESCE($2, profile_visibility),
         show_gpa = COALESCE($3, show_gpa),
         is_discoverable = CASE WHEN COALESCE($2, profile_visibility) = 'private' THEN false ELSE is_discoverable END
     WHERE user_id = $1`,
    [studentId, options.profileVisibility ?? null, options.showGpa ?? null],
  );
}

/** Flags a user as a demo account (`users.is_demo`), like the seed does for @skillbridge.dev users. */
export async function markDemo(db: Db, userId: string): Promise<void> {
  await db.query('UPDATE users SET is_demo = true WHERE id = $1', [userId]);
}

export async function blockCompany(db: Db, studentId: string, companyId: string): Promise<void> {
  await db.query(
    'INSERT INTO company_blocks (student_id, company_id) VALUES ($1, $2) ON CONFLICT DO NOTHING',
    [studentId, companyId],
  );
}

export interface InvitationRowInput {
  readonly projectId: string;
  readonly studentId: string;
  readonly invitedBy?: string | null;
  readonly message?: string;
  /** Stored status; `expired` is derived at read time, so build it with `sentDaysAgo` > 14 or `expiresOn`. */
  readonly status?: 'pending' | 'accepted' | 'declined' | 'cancelled';
  readonly declineReason?: 'busy' | 'not_interested' | 'skills_mismatch' | 'other' | null;
  readonly applicationId?: string | null;
  /** Days before today the invitation was sent (default 0). */
  readonly sentDaysAgo?: number;
  /** YYYY-MM-DD; default: the day it was sent + 14. */
  readonly expiresOn?: string;
  readonly reopenCount?: number;
}

export async function insertInvitation(db: Db, input: InvitationRowInput): Promise<string> {
  const sentDaysAgo = input.sentDaysAgo ?? 0;
  const status = input.status ?? 'pending';
  const { rows } = await db.query<{ id: string }>(
    `INSERT INTO project_invitations (project_id, student_id, invited_by, message, status, decline_reason,
                                      application_id, expires_on, reopen_count, created_at, responded_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, now() - make_interval(days => $10),
             CASE WHEN $5 = 'pending' THEN NULL ELSE now() END)
     RETURNING id`,
    [
      input.projectId,
      input.studentId,
      input.invitedBy ?? null,
      input.message ?? 'We would love to have you on this project.',
      status,
      input.declineReason ?? null,
      input.applicationId ?? null,
      input.expiresOn ?? addDays(todayIsoDate(), INVITATION_TTL_DAYS - sentDaysAgo),
      input.reopenCount ?? 0,
      sentDaysAgo,
    ],
  );
  return rows[0]?.id ?? '';
}

export interface MessageRowInput {
  readonly applicationId: string;
  readonly senderRole: Role;
  readonly senderId?: string | null;
  readonly body?: string;
  /** Minutes before now (default 0). */
  readonly minutesAgo?: number;
}

export async function insertMessage(db: Db, input: MessageRowInput): Promise<string> {
  const { rows } = await db.query<{ id: string }>(
    `INSERT INTO application_messages (application_id, sender_id, sender_role, body, created_at)
     VALUES ($1, $2, $3, $4, now() - make_interval(mins => $5))
     RETURNING id`,
    [input.applicationId, input.senderId ?? null, input.senderRole, input.body ?? 'Hello!', input.minutesAgo ?? 0],
  );
  return rows[0]?.id ?? '';
}

/** Records that one side of the thread read it `minutesAgo` minutes ago (default: now). */
export async function markThreadRead(db: Db, applicationId: string, readerRole: Role, minutesAgo = 0): Promise<void> {
  await db.query(
    `INSERT INTO application_thread_reads (application_id, reader_role, last_read_at)
     VALUES ($1, $2, now() - make_interval(mins => $3))
     ON CONFLICT (application_id, reader_role) DO UPDATE SET last_read_at = EXCLUDED.last_read_at`,
    [applicationId, readerRole, minutesAgo],
  );
}

export interface ShortlistRowInput {
  readonly companyId: string;
  readonly studentId: string;
  readonly note?: string;
  readonly tags?: readonly string[];
  readonly addedBy?: string | null;
  /** Minutes before now the student was added (default 0). */
  readonly minutesAgo?: number;
}

export async function addToShortlist(db: Db, input: ShortlistRowInput): Promise<void> {
  await db.query(
    `INSERT INTO company_shortlist (company_id, student_id, note, tags, added_by, created_at, updated_at)
     VALUES ($1, $2, $3, $4, $5, now() - make_interval(mins => $6), now() - make_interval(mins => $6))`,
    [input.companyId, input.studentId, input.note ?? '', [...(input.tags ?? [])], input.addedBy ?? null, input.minutesAgo ?? 0],
  );
}
