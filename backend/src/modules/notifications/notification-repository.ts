import type { Queryable } from '../../db/pool.js';
import type { AppNotification } from '../../types/api.js';

/** The notification kinds of v0.0.2 (refs: the application for 'message', the invitation for 'invitation'). */
export const NOTIFICATION_KIND = { message: 'message', invitation: 'invitation' } as const;

export interface NewNotification {
  readonly userId: string;
  /** Plain text; never a chat message body or an invitation message. */
  readonly message: string;
  /** In-app path the notification links to, e.g. "/my-projects?tab=active". */
  readonly link: string;
  /** Groups notifications about one thing, e.g. 'message' or 'invitation'; '' (the default) = none. */
  readonly kind?: string;
  /** The entity the notification is about (the application id for 'message'). */
  readonly refId?: string | null;
}

/** A notification without a ref, for bulk inserts (`createMany`). */
export type PlainNotification = Omit<NewNotification, 'refId'>;

/** A notification about one entity: there is at most one unread row per (user, kind, refId). */
export interface RefNotification extends NewNotification {
  readonly kind: string;
  readonly refId: string;
}

export interface NotificationRepository {
  /** Inserts a notification; with `kind` + `refId` it bumps an existing unread one instead (see `createOrBump`). */
  create(notification: NewNotification): Promise<void>;
  /** Inserts many ref-less notifications in one statement (e.g. every applicant of a closed listing). */
  createMany(notifications: readonly PlainNotification[]): Promise<void>;
  /** One unread row per (user, kind, refId): updates its message and link and moves it to the top, else inserts. */
  createOrBump(notification: RefNotification): Promise<void>;
  listLatest(userId: string, limit: number): Promise<AppNotification[]>;
  countUnread(userId: string): Promise<number>;
  /** Message threads with messages from the other side newer than the viewer's side last read them. */
  countUnreadThreads(userId: string): Promise<number>;
  markAllRead(userId: string): Promise<void>;
  /** Idempotent; false when the notification does not exist or belongs to someone else. */
  markOneRead(userId: string, notificationId: string): Promise<boolean>;
  /** Marks the user's unread notifications about (kind, refId) read, e.g. when a thread is opened. */
  markRefRead(userId: string, kind: string, refId: string): Promise<void>;
  /** Whether the user got a notification about (kind, refId) at or after `since`, read or not. */
  wasNotifiedSince(userId: string, kind: string, refId: string, since: Date): Promise<boolean>;
}

interface NotificationRow {
  readonly id: string;
  readonly message: string;
  readonly link: string;
  readonly read_at: Date | null;
  readonly created_at: Date;
}

function toNotification(row: NotificationRow): AppNotification {
  return {
    id: row.id,
    message: row.message,
    link: row.link,
    readAt: row.read_at ? row.read_at.toISOString() : null,
    createdAt: row.created_at.toISOString(),
  };
}

/** The conflict target is the partial unique index `(user_id, kind, ref_id) WHERE read_at IS NULL AND ref_id IS NOT NULL`. */
const UPSERT_SQL = `
  INSERT INTO notifications (user_id, message, link, kind, ref_id) VALUES ($1, $2, $3, $4, $5)
  ON CONFLICT (user_id, kind, ref_id) WHERE read_at IS NULL AND ref_id IS NOT NULL
  DO UPDATE SET message = EXCLUDED.message, link = EXCLUDED.link, created_at = now()`;

/**
 * Threads the user takes part in, as the student (`a.student_id`) or as the owner of the project's company, with a
 * message from the other side newer than their side's `last_read_at` (no read row = never read).
 */
const UNREAD_THREADS_SQL = `
  SELECT count(*)::int AS unread
  FROM (
    SELECT a.id, 'student' AS reader_role, 'company' AS sender_role
    FROM applications a WHERE a.student_id = $1
    UNION ALL
    SELECT a.id, 'company', 'student'
    FROM applications a JOIN projects p ON p.id = a.project_id JOIN companies c ON c.id = p.company_id
    WHERE c.owner_id = $1
  ) t
  WHERE EXISTS (
    SELECT 1 FROM application_messages m
    WHERE m.application_id = t.id AND m.sender_role = t.sender_role
      AND m.created_at > COALESCE(
        (SELECT tr.last_read_at FROM application_thread_reads tr
         WHERE tr.application_id = t.id AND tr.reader_role = t.reader_role),
        '-infinity'::timestamptz)
  )`;

async function upsert(db: Queryable, notification: RefNotification): Promise<void> {
  const { userId, message, link, kind, refId } = notification;
  await db.query(UPSERT_SQL, [userId, message, link, kind, refId]);
}

async function create(db: Queryable, notification: NewNotification): Promise<void> {
  const { userId, message, link, kind = '', refId = null } = notification;
  if (refId !== null && kind === '') throw new Error('A notification with a refId needs a kind');
  if (refId !== null) {
    await upsert(db, { userId, message, link, kind, refId });
    return;
  }
  await db.query('INSERT INTO notifications (user_id, message, link, kind) VALUES ($1, $2, $3, $4)', [
    userId,
    message,
    link,
    kind,
  ]);
}

async function createMany(db: Queryable, notifications: readonly PlainNotification[]): Promise<void> {
  if (notifications.length === 0) return;
  await db.query(
    `INSERT INTO notifications (user_id, message, link, kind)
     SELECT * FROM unnest($1::uuid[], $2::text[], $3::text[], $4::text[])`,
    [
      notifications.map((n) => n.userId),
      notifications.map((n) => n.message),
      notifications.map((n) => n.link),
      notifications.map((n) => n.kind ?? ''),
    ],
  );
}

async function listLatest(db: Queryable, userId: string, limit: number): Promise<AppNotification[]> {
  const { rows } = await db.query<NotificationRow>(
    `SELECT id, message, link, read_at, created_at FROM notifications
     WHERE user_id = $1 ORDER BY created_at DESC, id DESC LIMIT $2`,
    [userId, limit],
  );
  return rows.map(toNotification);
}

async function countOf(db: Queryable, sql: string, params: readonly unknown[]): Promise<number> {
  const { rows } = await db.query<{ unread: number }>(sql, [...params]);
  return rows[0]?.unread ?? 0;
}

async function markOneRead(db: Queryable, userId: string, notificationId: string): Promise<boolean> {
  const { rowCount } = await db.query(
    'UPDATE notifications SET read_at = COALESCE(read_at, now()) WHERE id = $2 AND user_id = $1',
    [userId, notificationId],
  );
  return (rowCount ?? 0) > 0;
}

async function markRefRead(db: Queryable, userId: string, kind: string, refId: string): Promise<void> {
  await db.query(
    `UPDATE notifications SET read_at = now()
     WHERE user_id = $1 AND kind = $2 AND ref_id = $3 AND read_at IS NULL`,
    [userId, kind, refId],
  );
}

async function wasNotifiedSince(db: Queryable, userId: string, kind: string, refId: string, since: Date): Promise<boolean> {
  const { rows } = await db.query<{ notified: boolean }>(
    `SELECT EXISTS (SELECT 1 FROM notifications
                    WHERE user_id = $1 AND kind = $2 AND ref_id = $3 AND created_at >= $4) AS notified`,
    [userId, kind, refId, since],
  );
  return rows[0]?.notified ?? false;
}

/** pg implementation of NotificationRepository; `db` may be the pool or a transaction client. */
export function createNotificationRepository(db: Queryable): NotificationRepository {
  return {
    create: (notification) => create(db, notification),
    createMany: (notifications) => createMany(db, notifications),
    createOrBump: (notification) => upsert(db, notification),
    listLatest: (userId, limit) => listLatest(db, userId, limit),
    countUnread: (userId) =>
      countOf(db, 'SELECT count(*)::int AS unread FROM notifications WHERE user_id = $1 AND read_at IS NULL', [userId]),
    countUnreadThreads: (userId) => countOf(db, UNREAD_THREADS_SQL, [userId]),
    markAllRead: async (userId) => {
      await db.query('UPDATE notifications SET read_at = now() WHERE user_id = $1 AND read_at IS NULL', [userId]);
    },
    markOneRead: (userId, notificationId) => markOneRead(db, userId, notificationId),
    markRefRead: (userId, kind, refId) => markRefRead(db, userId, kind, refId),
    wasNotifiedSince: (userId, kind, refId, since) => wasNotifiedSince(db, userId, kind, refId, since),
  };
}
