import { truncateText } from '../../lib/text.js';
import type {
  ApplicationStatus,
  ThreadCounterpart,
  ThreadMessage,
  ThreadSummary,
  UserRole,
} from '../../types/api.js';
import { type CompanySummaryRow, toCompanySummary, toIso } from '../shared/rows.js';
import { COMPANY_SUMMARY_COLUMNS } from '../shared/sql.js';
import { PREVIEW_LENGTH } from './message-rules.js';

/** Raw rows of the message queries and their mappers to the API DTOs. */

/** Both parties of a thread (aliases: a = applications, c = companies, u = the student, sp = their profile). */
export const THREAD_PARTY_COLUMNS = `${COMPANY_SUMMARY_COLUMNS},
  u.id AS student_id, u.full_name AS student_name, COALESCE(sp.avatar_url, u.avatar_url) AS student_avatar_url`;

export interface ThreadPartyRow extends CompanySummaryRow {
  readonly student_id: string;
  readonly student_name: string;
  readonly student_avatar_url: string | null;
}

/** The side the viewer talks to: the company for a student viewer, the student for a company viewer. */
export function toCounterpart(row: ThreadPartyRow, viewerRole: UserRole): ThreadCounterpart {
  if (viewerRole === 'student') {
    const company = toCompanySummary(row);
    return { name: company.name, avatarUrl: company.logoUrl, role: 'company', studentId: null, company };
  }
  return {
    name: row.student_name,
    avatarUrl: row.student_avatar_url,
    role: 'student',
    studentId: row.student_id,
    company: null,
  };
}

/** One message with its sender (LEFT JOINed: a deleted account leaves the sender columns null). */
export const MESSAGE_COLUMNS = `
  m.id, m.body, m.created_at, m.sender_role,
  COALESCE(su.full_name, '') AS sender_name, COALESCE(ssp.avatar_url, su.avatar_url) AS sender_avatar_url`;

export const MESSAGE_SENDER_JOINS = `
  LEFT JOIN users su ON su.id = m.sender_id
  LEFT JOIN student_profiles ssp ON ssp.user_id = su.id`;

export interface MessageRow {
  readonly id: string;
  readonly body: string;
  readonly created_at: Date;
  readonly sender_role: UserRole;
  readonly sender_name: string;
  readonly sender_avatar_url: string | null;
}

export function toThreadMessage(row: MessageRow, viewerRole: UserRole): ThreadMessage {
  return {
    id: row.id,
    body: row.body,
    createdAt: toIso(row.created_at),
    mine: row.sender_role === viewerRole,
    senderRole: row.sender_role,
    senderName: row.sender_name,
    senderAvatarUrl: row.sender_avatar_url,
  };
}

export interface ThreadSummaryRow extends ThreadPartyRow {
  readonly application_id: string;
  readonly status: ApplicationStatus;
  readonly project_id: string;
  readonly project_title: string;
  readonly last_body: string;
  readonly last_created_at: Date;
  readonly last_sender_role: UserRole;
  readonly unread_count: number;
}

export function toThreadSummary(row: ThreadSummaryRow, viewerRole: UserRole): ThreadSummary {
  return {
    applicationId: row.application_id,
    applicationStatus: row.status,
    project: { id: row.project_id, title: row.project_title },
    counterpart: toCounterpart(row, viewerRole),
    lastMessage: {
      preview: truncateText(row.last_body, PREVIEW_LENGTH),
      createdAt: toIso(row.last_created_at),
      mine: row.last_sender_role === viewerRole,
    },
    unreadCount: row.unread_count,
  };
}
