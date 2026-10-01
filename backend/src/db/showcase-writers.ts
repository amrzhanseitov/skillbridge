import { todayIsoDate } from '../lib/dates.js';
import type { ApplicationEventType, ApplicationStatus } from '../types/api.js';
import type { Queryable } from './pool.js';
import { seedId } from './seed-ids.js';
import type { ShowcaseMessage, ShowcaseSender } from './showcase-story.js';

/** Low-level inserts for the showcase (showcase.ts). Every `ago` is minutes before `now`. */

export const at = (now: Date, ago: number): Date => new Date(now.getTime() - ago * 60_000);
export const dayOf = (now: Date, ago: number): string => todayIsoDate(at(now, ago));

export interface Parties {
  readonly studentId: string;
  readonly ownerId: string;
}

export interface NewApplication {
  readonly id: string;
  readonly projectId: string;
  readonly studentId: string;
  readonly status: ApplicationStatus;
  readonly source: 'marketplace' | 'invitation';
  readonly motivation: string;
  readonly createdAgo: number;
  readonly updatedAgo: number;
  readonly acceptedAgo?: number;
  readonly dueDate?: string;
  readonly revisionCount?: number;
}

export async function insertApplication(q: Queryable, now: Date, app: NewApplication): Promise<void> {
  await q.query(
    `INSERT INTO applications (id, project_id, student_id, status, source, motivation, created_at, updated_at,
                               accepted_at, due_date, revision_count)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
    [
      app.id,
      app.projectId,
      app.studentId,
      app.status,
      app.source,
      app.motivation,
      at(now, app.createdAgo),
      at(now, app.updatedAgo),
      app.acceptedAgo === undefined ? null : at(now, app.acceptedAgo),
      app.dueDate ?? null,
      app.revisionCount ?? 0,
    ],
  );
}

export interface NewSubmission {
  readonly linkUrl: string;
  readonly notes: string;
}

export async function insertSubmission(q: Queryable, now: Date, applicationId: string, work: NewSubmission, ago: number): Promise<void> {
  await q.query('INSERT INTO submissions (application_id, link_url, notes, submitted_at) VALUES ($1, $2, $3, $4)', [
    applicationId,
    work.linkUrl,
    work.notes,
    at(now, ago),
  ]);
}

export interface NewReview {
  readonly rating: number;
  readonly feedback: string;
  readonly verifiedSkills: readonly string[];
}

export async function insertReview(
  q: Queryable,
  now: Date,
  applicationId: string,
  review: NewReview & { readonly certificateCode: string },
  ago: number,
): Promise<void> {
  await q.query(
    `INSERT INTO reviews (application_id, rating, feedback, verified_skills, certificate_code, created_at)
     VALUES ($1, $2, $3, $4, $5, $6)`,
    [applicationId, review.rating, review.feedback, [...review.verifiedSkills], review.certificateCode, at(now, ago)],
  );
}

export interface NewEvent {
  readonly type: ApplicationEventType;
  readonly actor: ShowcaseSender;
  readonly ago: number;
  readonly note?: string;
}

export async function insertEvents(
  q: Queryable,
  now: Date,
  applicationId: string,
  parties: Parties,
  events: readonly NewEvent[],
): Promise<void> {
  for (const event of events) {
    await q.query(
      `INSERT INTO application_events (application_id, actor_id, actor_role, type, note, created_at)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [
        applicationId,
        event.actor === 'student' ? parties.studentId : parties.ownerId,
        event.actor,
        event.type,
        event.note ?? '',
        at(now, event.ago),
      ],
    );
  }
}

export interface ThreadReads {
  readonly studentAgo: number;
  readonly companyAgo: number;
}

/** The conversation plus when each side last opened it (older than the other side's last message = unread). */
export async function insertThread(
  q: Queryable,
  now: Date,
  applicationId: string,
  parties: Parties,
  messages: readonly ShowcaseMessage[],
  reads: ThreadReads,
): Promise<number> {
  for (const [index, message] of messages.entries()) {
    await q.query(
      `INSERT INTO application_messages (id, application_id, sender_id, sender_role, body, created_at)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [
        seedId(`showcase-message:${applicationId}:${index}`),
        applicationId,
        message.from === 'student' ? parties.studentId : parties.ownerId,
        message.from,
        message.body,
        at(now, message.ago),
      ],
    );
  }
  const roles = [
    ['student', reads.studentAgo],
    ['company', reads.companyAgo],
  ] as const;
  for (const [role, ago] of roles) {
    await q.query(
      'INSERT INTO application_thread_reads (application_id, reader_role, last_read_at) VALUES ($1, $2, $3)',
      [applicationId, role, at(now, ago)],
    );
  }
  return messages.length;
}

export interface NewNotice {
  readonly userId: string;
  readonly message: string;
  readonly link: string;
  readonly ago: number;
  readonly read: boolean;
  /** 'message' / 'invitation' with the application / invitation id, like the live app writes them. */
  readonly kind?: string;
  readonly refId?: string;
}

export async function insertNotifications(q: Queryable, now: Date, notices: readonly NewNotice[]): Promise<void> {
  for (const notice of notices) {
    const createdAt = at(now, notice.ago);
    await q.query(
      `INSERT INTO notifications (user_id, message, link, kind, ref_id, read_at, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [notice.userId, notice.message, notice.link, notice.kind ?? '', notice.refId ?? null, notice.read ? createdAt : null, createdAt],
    );
  }
}
