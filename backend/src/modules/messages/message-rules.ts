import type { ApplicationStatus, UserRole } from '../../types/api.js';

/** Conversation rules (docs/api-contract.md, "Messages"): pure functions, no I/O. */

/** GET returns at most this many messages (the latest ones, oldest first). */
export const THREAD_PAGE_LIMIT = 200;
/** ThreadLastMessage.preview length, in characters. */
export const PREVIEW_LENGTH = 140;
/** A completed application's thread closes this long after the review. */
export const CLOSE_AFTER_COMPLETION_MS = 30 * 24 * 60 * 60 * 1000;

export const MESSAGE_NOT_FOUND = 'Message not found';
export const OWN_MESSAGE_REPORT = "You can't report your own message";
export const CONVERSATION_CLOSED = 'This conversation is closed';
export const CLOSED_AFTER_COMPLETION = 'Conversations close 30 days after completion';

/** Everything `readOnlyReason` needs to know about a thread, from the viewer's side. */
export interface ThreadFacts {
  readonly viewerRole: UserRole;
  readonly status: ApplicationStatus;
  readonly companyName: string;
  readonly companyOwnerId: string | null;
  /** The student blocked the company (company_blocks). */
  readonly blocked: boolean;
  /** ISO timestamp of the review; null until completed. */
  readonly reviewedAt: string | null;
  readonly studentMessages: number;
  readonly companyMessages: number;
}

function closedAfterCompletion(facts: ThreadFacts, now: Date): boolean {
  if (facts.status !== 'completed' || facts.reviewedAt === null) return false;
  return now.getTime() - Date.parse(facts.reviewedAt) > CLOSE_AFTER_COMPLETION_MS;
}

/**
 * The student has only applied, already wrote once, and the company has not answered yet.
 * Counts are per application, and applying again reactivates the same application (same thread),
 * so a message sent before a withdrawal still counts: the company owes a reply either way.
 */
function waitingForReply(facts: ThreadFacts): boolean {
  return (
    facts.viewerRole === 'student' &&
    facts.status === 'applied' &&
    facts.studentMessages > 0 &&
    facts.companyMessages === 0
  );
}

/**
 * Why the viewer cannot send in this thread, or null when they can. The first matching rule wins:
 * closed statuses, a block, 30 days after completion, an ownerless company, then the student pre-reply guard.
 */
export function readOnlyReason(facts: ThreadFacts, now: Date = new Date()): string | null {
  if (facts.status === 'declined' || facts.status === 'withdrawn') return CONVERSATION_CLOSED;
  if (facts.blocked) return CONVERSATION_CLOSED;
  if (closedAfterCompletion(facts, now)) return CLOSED_AFTER_COMPLETION;
  if (facts.companyOwnerId === null) return `${facts.companyName} doesn't have an active SkillBridge account yet`;
  if (waitingForReply(facts)) return `Wait for ${facts.companyName} to reply before sending another message`;
  return null;
}

export interface MessageNoticeSubject {
  readonly applicationId: string;
  readonly projectTitle: string;
  /** The company name when the company wrote, the student's full name when the student wrote. */
  readonly senderName: string;
}

/** The recipient's coalesced notification; it never contains the message body. */
export function messageNotice(subject: MessageNoticeSubject): { readonly message: string; readonly link: string } {
  return {
    message: `New message from ${subject.senderName} about ${subject.projectTitle}`,
    link: `/messages?application=${subject.applicationId}`,
  };
}

/** The other side of a conversation. */
export function otherSide(role: UserRole): UserRole {
  return role === 'student' ? 'company' : 'student';
}
