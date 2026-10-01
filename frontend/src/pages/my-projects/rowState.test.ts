import { describe, expect, it } from 'vitest';
import type { ThreadList } from '../../api/types';
import {
  activeChangeRequest,
  companyFeedback,
  dueDateOf,
  exitLabel,
  hasConversation,
  mayGreet,
  revisionRound,
  threadHasMessages,
} from './rowState';
import {
  appliedApp,
  changesRequestedApp,
  completedApp,
  declinedApp,
  endedApp,
  feedbackDeclinedApp,
  inProgressApp,
  invitedApp,
  leftApp,
  submittedApp,
} from './testData';

describe('rowState', () => {
  it('labels exits after the work started', () => {
    expect(exitLabel(endedApp)).toBe('Ended');
    expect(exitLabel(leftApp)).toBe('Left');
    expect(exitLabel(declinedApp)).toBeNull();
    expect(exitLabel({ ...appliedApp, status: 'withdrawn' })).toBeNull();
    expect(exitLabel(changesRequestedApp)).toBeNull();
  });

  it('shows a due date only while in progress', () => {
    expect(dueDateOf(changesRequestedApp)).toBe('2026-10-12');
    expect(dueDateOf(inProgressApp)).toBeNull();
    expect(dueDateOf({ ...changesRequestedApp, status: 'submitted' })).toBeNull();
  });

  it('exposes the change request and its round while the work is back in progress', () => {
    expect(activeChangeRequest(changesRequestedApp)?.note).toContain('mobile breakpoints');
    expect(activeChangeRequest({ ...changesRequestedApp, status: 'submitted' })).toBeNull();
    expect(revisionRound(changesRequestedApp)).toBe('Round 1 of 2');
    expect(revisionRound({ ...changesRequestedApp, revisionCount: 2 })).toBe('Round 2 of 2');
  });

  it('shows company feedback on declined rows with a reason', () => {
    expect(companyFeedback(feedbackDeclinedApp)).toBe(feedbackDeclinedApp.decisionReason);
    expect(companyFeedback(endedApp)).toBe(endedApp.decisionReason);
    expect(companyFeedback(declinedApp)).toBeNull();
    expect(companyFeedback({ ...declinedApp, decisionReason: '   ' })).toBeNull();
    expect(companyFeedback({ ...leftApp, decisionReason: 'Old' })).toBeNull();
  });

  it('offers a conversation unless the application ended before the work started', () => {
    for (const application of [appliedApp, inProgressApp, submittedApp, endedApp, leftApp]) {
      expect(hasConversation(application)).toBe(true);
    }
    expect(hasConversation(declinedApp)).toBe(false);
    expect(hasConversation({ ...appliedApp, status: 'withdrawn' })).toBe(false);
  });

  it('keeps completed work messageable for 30 days after the review', () => {
    // completedApp was reviewed on 2026-10-01T12:00Z.
    expect(hasConversation(completedApp, new Date('2026-10-31T11:00:00.000Z'))).toBe(true);
    expect(hasConversation(completedApp, new Date('2026-11-01T13:00:00.000Z'))).toBe(false);
  });

  it('nudges a greeting only on fresh invitation work', () => {
    expect(mayGreet(invitedApp)).toBe(true);
    expect(mayGreet({ ...invitedApp, source: 'marketplace' })).toBe(false);
    expect(mayGreet({ ...invitedApp, status: 'submitted' })).toBe(false);
    expect(mayGreet({ ...invitedApp, revisionCount: 1 })).toBe(false);
    expect(mayGreet({ ...invitedApp, submission: changesRequestedApp.submission })).toBe(false);
  });

  it('finds messages in the thread list', () => {
    const summary = {
      applicationId: invitedApp.id,
      applicationStatus: 'in_progress' as const,
      project: { id: invitedApp.project.id, title: invitedApp.project.title },
      counterpart: { name: 'Stripe', avatarUrl: null, role: 'company' as const, studentId: null, company: null },
      lastMessage: { preview: 'Hi', createdAt: '2026-09-25T10:00:00.000Z', mine: true },
      unreadCount: 0,
    };
    const list: ThreadList = { items: [summary], unreadTotal: 0 };
    expect(threadHasMessages(list, invitedApp.id)).toBe(true);
    expect(threadHasMessages(list, 'other')).toBe(false);
    expect(threadHasMessages({ items: [{ ...summary, lastMessage: null }], unreadTotal: 0 }, invitedApp.id)).toBe(false);
    expect(threadHasMessages(undefined, invitedApp.id)).toBe(false);
  });
});
