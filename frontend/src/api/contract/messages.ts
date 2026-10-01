import type { ApplicationStatus } from './applications.js';
import type { UserRole } from './common.js';
import type { CompanySummary } from './companies.js';

/** v0.0.2 conversations: one thread per application, between the student and the owning company. */

/** The other side of a thread. */
export interface ThreadCounterpart {
  /** Company name for a student viewer, student full name for a company viewer. */
  readonly name: string;
  /** Company logo or student avatar. */
  readonly avatarUrl: string | null;
  readonly role: UserRole;
  /** Set when the counterpart is a student (links to the passport). */
  readonly studentId: string | null;
  /** Set when the counterpart is a company; `isVerified === false` shows "Not verified yet" and the safety hint. */
  readonly company: CompanySummary | null;
}

export interface ThreadMessage {
  readonly id: string;
  /** Plain text, 1–2000 chars; render through PlainText (http(s) links only). */
  readonly body: string;
  readonly createdAt: string;
  /** Sent by the viewer's side (sender role equals the viewer's role). */
  readonly mine: boolean;
  readonly senderRole: UserRole;
  /** '' when the sender's account no longer exists. */
  readonly senderName: string;
  readonly senderAvatarUrl: string | null;
}

/** GET /api/applications/:id/messages */
export interface MessageThread {
  readonly applicationId: string;
  readonly applicationStatus: ApplicationStatus;
  readonly project: { readonly id: string; readonly title: string };
  readonly counterpart: ThreadCounterpart;
  /** Oldest first; the latest 200, or with `after` only the newer ones. */
  readonly items: readonly ThreadMessage[];
  /** false = read-only; `readOnlyReason` says why. */
  readonly canSend: boolean;
  readonly readOnlyReason: string | null;
}

export interface ThreadLastMessage {
  /** First 140 characters of the body. */
  readonly preview: string;
  readonly createdAt: string;
  readonly mine: boolean;
}

export interface ThreadSummary {
  readonly applicationId: string;
  readonly applicationStatus: ApplicationStatus;
  readonly project: { readonly id: string; readonly title: string };
  readonly counterpart: ThreadCounterpart;
  readonly lastMessage: ThreadLastMessage | null;
  /** Messages from the other side newer than the viewer's side last read the thread. */
  readonly unreadCount: number;
}

/** GET /api/messages/threads: threads with at least one message, newest last message first. */
export interface ThreadList {
  readonly items: readonly ThreadSummary[];
  /** Threads with unreadCount > 0 (same number as NotificationList.unreadMessages). */
  readonly unreadTotal: number;
}

/** POST /api/applications/:id/messages: `body` 1–2000 chars after trimming. */
export interface SendMessageInput {
  readonly body: string;
}

/** POST /api/messages/:id/report: `reason` 0–500 chars. */
export interface ReportMessageInput {
  readonly reason: string;
}
