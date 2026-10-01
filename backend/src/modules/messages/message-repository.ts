import type { Queryable } from '../../db/pool.js';
import type { ThreadCounterpart, ThreadMessage, ThreadSummary, UserRole } from '../../types/api.js';
import {
  MESSAGE_COLUMNS,
  MESSAGE_SENDER_JOINS,
  type MessageRow,
  THREAD_PARTY_COLUMNS,
  type ThreadPartyRow,
  type ThreadSummaryRow,
  toCounterpart,
  toThreadMessage,
  toThreadSummary,
} from './message-rows.js';
import { otherSide, THREAD_PAGE_LIMIT } from './message-rules.js';

export interface MessageCounts {
  readonly studentMessages: number;
  readonly companyMessages: number;
}

export interface StoredMessage {
  readonly id: string;
  readonly applicationId: string;
  readonly senderRole: UserRole;
}

export interface NewMessage {
  readonly applicationId: string;
  readonly senderId: string;
  readonly senderRole: UserRole;
  readonly body: string;
}

/** Who is looking: their role, plus their own id (student) or their company's id (company). */
export interface ThreadViewer {
  readonly role: UserRole;
  readonly scopeId: string;
}

export interface MessageRepository {
  counterpart(applicationId: string, viewerRole: UserRole): Promise<ThreadCounterpart | null>;
  /** Oldest first: the latest `THREAD_PAGE_LIMIT`, or only those newer than `after` (millisecond precision). */
  listMessages(applicationId: string, viewerRole: UserRole, after: string | null): Promise<ThreadMessage[]>;
  counts(applicationId: string): Promise<MessageCounts>;
  insert(message: NewMessage): Promise<ThreadMessage>;
  /** Upserts the side's `last_read_at` to now (never moves it back). */
  markRead(applicationId: string, readerRole: UserRole): Promise<void>;
  findMessage(messageId: string): Promise<StoredMessage | null>;
  /** One report per (message, reporter); true when this call stored it. */
  report(messageId: string, reporterId: string, reason: string): Promise<boolean>;
  /** Threads with at least one message, newest last message first. */
  listThreads(viewer: ThreadViewer): Promise<ThreadSummary[]>;
}

const PARTIES_FROM = `
  FROM applications a
  JOIN projects p ON p.id = a.project_id
  JOIN companies c ON c.id = p.company_id
  JOIN users u ON u.id = a.student_id
  LEFT JOIN student_profiles sp ON sp.user_id = u.id`;

async function counterpart(db: Queryable, applicationId: string, viewerRole: UserRole): Promise<ThreadCounterpart | null> {
  const { rows } = await db.query<ThreadPartyRow>(`SELECT ${THREAD_PARTY_COLUMNS} ${PARTIES_FROM} WHERE a.id = $1`, [
    applicationId,
  ]);
  return rows[0] ? toCounterpart(rows[0], viewerRole) : null;
}

/** ISO strings carry milliseconds while timestamptz keeps microseconds: compare at the client's precision. */
const LIST_MESSAGES_SQL = `
  SELECT * FROM (
    SELECT ${MESSAGE_COLUMNS}
    FROM application_messages m ${MESSAGE_SENDER_JOINS}
    WHERE m.application_id = $1
      AND ($2::timestamptz IS NULL OR date_trunc('milliseconds', m.created_at) > $2::timestamptz)
    ORDER BY m.created_at DESC, m.id DESC
    LIMIT $3
  ) latest
  ORDER BY created_at ASC, id ASC`;

async function listMessages(
  db: Queryable,
  applicationId: string,
  viewerRole: UserRole,
  after: string | null,
): Promise<ThreadMessage[]> {
  const { rows } = await db.query<MessageRow>(LIST_MESSAGES_SQL, [applicationId, after, THREAD_PAGE_LIMIT]);
  return rows.map((row) => toThreadMessage(row, viewerRole));
}

async function counts(db: Queryable, applicationId: string): Promise<MessageCounts> {
  const { rows } = await db.query<{ student_messages: number; company_messages: number }>(
    `SELECT count(*) FILTER (WHERE sender_role = 'student')::int AS student_messages,
            count(*) FILTER (WHERE sender_role = 'company')::int AS company_messages
     FROM application_messages WHERE application_id = $1`,
    [applicationId],
  );
  return { studentMessages: rows[0]?.student_messages ?? 0, companyMessages: rows[0]?.company_messages ?? 0 };
}

async function insert(db: Queryable, message: NewMessage): Promise<ThreadMessage> {
  const { rows } = await db.query<MessageRow>(
    `WITH m AS (
       INSERT INTO application_messages (application_id, sender_id, sender_role, body)
       VALUES ($1, $2, $3, $4) RETURNING *
     )
     SELECT ${MESSAGE_COLUMNS} FROM m ${MESSAGE_SENDER_JOINS}`,
    [message.applicationId, message.senderId, message.senderRole, message.body],
  );
  const row = rows[0];
  if (!row) throw new Error('Message insert returned no row');
  return toThreadMessage(row, message.senderRole);
}

async function markRead(db: Queryable, applicationId: string, readerRole: UserRole): Promise<void> {
  await db.query(
    `INSERT INTO application_thread_reads (application_id, reader_role, last_read_at) VALUES ($1, $2, now())
     ON CONFLICT (application_id, reader_role)
     DO UPDATE SET last_read_at = GREATEST(application_thread_reads.last_read_at, EXCLUDED.last_read_at)`,
    [applicationId, readerRole],
  );
}

async function findMessage(db: Queryable, messageId: string): Promise<StoredMessage | null> {
  const { rows } = await db.query<{ id: string; application_id: string; sender_role: UserRole }>(
    'SELECT id, application_id, sender_role FROM application_messages WHERE id = $1',
    [messageId],
  );
  const row = rows[0];
  return row ? { id: row.id, applicationId: row.application_id, senderRole: row.sender_role } : null;
}

async function report(db: Queryable, messageId: string, reporterId: string, reason: string): Promise<boolean> {
  const { rowCount } = await db.query(
    `INSERT INTO message_reports (message_id, reporter_id, reason) VALUES ($1, $2, $3)
     ON CONFLICT (message_id, reporter_id) DO NOTHING`,
    [messageId, reporterId, reason],
  );
  return (rowCount ?? 0) > 0;
}

/** Fixed per role (never user input): which column scopes the viewer's threads. */
const THREAD_SCOPE: Record<UserRole, string> = { student: 'a.student_id', company: 'p.company_id' };

function threadListSql(role: UserRole): string {
  return `
    SELECT a.id AS application_id, a.status, p.id AS project_id, p.title AS project_title, ${THREAD_PARTY_COLUMNS},
           lm.body AS last_body, lm.created_at AS last_created_at, lm.sender_role AS last_sender_role,
           (SELECT count(*)::int FROM application_messages um
            WHERE um.application_id = a.id AND um.sender_role = $3
              AND um.created_at > COALESCE(tr.last_read_at, '-infinity'::timestamptz)) AS unread_count
    ${PARTIES_FROM}
    JOIN LATERAL (
      SELECT m.body, m.created_at, m.sender_role FROM application_messages m
      WHERE m.application_id = a.id ORDER BY m.created_at DESC, m.id DESC LIMIT 1
    ) lm ON true
    LEFT JOIN application_thread_reads tr ON tr.application_id = a.id AND tr.reader_role = $2
    WHERE ${THREAD_SCOPE[role]} = $1
    ORDER BY lm.created_at DESC, a.id DESC`;
}

async function listThreads(db: Queryable, viewer: ThreadViewer): Promise<ThreadSummary[]> {
  const { rows } = await db.query<ThreadSummaryRow>(threadListSql(viewer.role), [
    viewer.scopeId,
    viewer.role,
    otherSide(viewer.role),
  ]);
  return rows.map((row) => toThreadSummary(row, viewer.role));
}

/** pg implementation of MessageRepository; `db` may be the pool or a transaction client. */
export function createMessageRepository(db: Queryable): MessageRepository {
  return {
    counterpart: (applicationId, viewerRole) => counterpart(db, applicationId, viewerRole),
    listMessages: (applicationId, viewerRole, after) => listMessages(db, applicationId, viewerRole, after),
    counts: (applicationId) => counts(db, applicationId),
    insert: (message) => insert(db, message),
    markRead: (applicationId, readerRole) => markRead(db, applicationId, readerRole),
    findMessage: (messageId) => findMessage(db, messageId),
    report: (messageId, reporterId, reason) => report(db, messageId, reporterId, reason),
    listThreads: (viewer) => listThreads(db, viewer),
  };
}
