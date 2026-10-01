import type { MyApplication, ThreadList } from '../../api/types';
import { MAX_REVISIONS } from '../../lib/limits';

/** What a My Projects row shows for an application, derived from its status and v0.0.2 workflow fields. */

/** Status pill override: `declined` + acceptedAt reads "Ended", `withdrawn` + acceptedAt reads "Left". */
export type ExitLabel = 'Ended' | 'Left';

export function exitLabel(application: MyApplication): ExitLabel | null {
  if (application.acceptedAt === null) return null;
  if (application.status === 'declined') return 'Ended';
  if (application.status === 'withdrawn') return 'Left';
  return null;
}

/** In progress with a due date: the row shows "DUE Oct 12 · 9 days left" instead of the listing deadline. */
export function dueDateOf(application: MyApplication): string | null {
  return application.status === 'in_progress' ? application.dueDate : null;
}

/** The change request the student is working on, if any (the server only sends it while in progress). */
export function activeChangeRequest(application: MyApplication): MyApplication['lastChangeRequest'] {
  return application.status === 'in_progress' ? application.lastChangeRequest : null;
}

/** "Round 1 of 2" for the change-request banner. */
export function revisionRound(application: MyApplication): string {
  return `Round ${Math.max(application.revisionCount, 1)} of ${MAX_REVISIONS}`;
}

/** The company's decline or end-engagement reason, shown as "Feedback from {Company}". */
export function companyFeedback(application: MyApplication): string | null {
  return application.status === 'declined' && application.decisionReason.trim() ? application.decisionReason : null;
}

/** Conversations close this many days after the company reviewed the work (docs/api-contract.md, "Messages"). */
export const THREAD_OPEN_DAYS_AFTER_REVIEW = 30;
const DAY_MS = 86_400_000;

/**
 * Rows with a conversation worth opening: everything the student is or was working on, and completed work while
 * its thread is still open. Applications declined or withdrawn before the work started have nothing to talk about.
 */
export function hasConversation(application: MyApplication, now: Date = new Date()): boolean {
  switch (application.status) {
    case 'declined':
    case 'withdrawn':
      return application.acceptedAt !== null;
    case 'completed': {
      const reviewedAt = Date.parse(application.review?.createdAt ?? application.updatedAt);
      return Number.isNaN(reviewedAt) || now.getTime() - reviewedAt <= THREAD_OPEN_DAYS_AFTER_REVIEW * DAY_MS;
    }
    default:
      return true;
  }
}

/** Work that started from "Accept & start" and has not been handed in yet: the student is nudged to say hi. */
export function mayGreet(application: MyApplication): boolean {
  return (
    application.source === 'invitation' &&
    application.status === 'in_progress' &&
    application.submission === null &&
    application.revisionCount === 0
  );
}

/** True once the thread list is known and holds a message for this application. */
export function threadHasMessages(threads: ThreadList | undefined, applicationId: string): boolean {
  return threads?.items.some((thread) => thread.applicationId === applicationId && thread.lastMessage !== null) ?? false;
}
