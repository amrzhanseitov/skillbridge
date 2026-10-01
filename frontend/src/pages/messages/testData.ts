/** Test builders for the messages track (only imported by tests). */
import type {
  CompanySummary,
  MessageThread,
  ThreadCounterpart,
  ThreadList,
  ThreadMessage,
  ThreadSummary,
} from '../../api/types';

export const APPLICATION_ID = '00000000-0000-4000-8000-0000000000a1';
export const OTHER_APPLICATION_ID = '00000000-0000-4000-8000-0000000000a2';
export const PROJECT = { id: '00000000-0000-4000-8000-0000000000b1', title: 'UI Redesign for checkout' } as const;

export const STRIPE: CompanySummary = {
  id: '00000000-0000-4000-8000-0000000000c1',
  name: 'Stripe',
  logoUrl: null,
  isVerified: true,
  industry: 'Fintech',
};

/** What a student sees on the other side of a thread. */
export function companyCounterpart(company: CompanySummary = STRIPE): ThreadCounterpart {
  return { name: company.name, avatarUrl: company.logoUrl, role: 'company', studentId: null, company };
}

/** What a company sees on the other side of a thread. */
export function studentCounterpart(name = 'Amir Zhanseitov'): ThreadCounterpart {
  return { name, avatarUrl: null, role: 'student', studentId: '00000000-0000-4000-8000-000000000001', company: null };
}

let sequence = 0;

export function buildThreadMessage(overrides: Partial<ThreadMessage> = {}): ThreadMessage {
  sequence += 1;
  return {
    id: `message-${sequence}`,
    body: 'Hello there',
    createdAt: new Date().toISOString(),
    mine: false,
    senderRole: 'company',
    senderName: 'Sarah Chen',
    senderAvatarUrl: null,
    ...overrides,
  };
}

export function buildThread(overrides: Partial<MessageThread> = {}): MessageThread {
  return {
    applicationId: APPLICATION_ID,
    applicationStatus: 'applied',
    project: PROJECT,
    counterpart: companyCounterpart(),
    items: [],
    canSend: true,
    readOnlyReason: null,
    ...overrides,
  };
}

export function buildThreadSummary(overrides: Partial<ThreadSummary> = {}): ThreadSummary {
  return {
    applicationId: APPLICATION_ID,
    applicationStatus: 'applied',
    project: PROJECT,
    counterpart: companyCounterpart(),
    lastMessage: { preview: 'Hello there', createdAt: new Date().toISOString(), mine: false },
    unreadCount: 0,
    ...overrides,
  };
}

export function buildThreadList(items: readonly ThreadSummary[]): ThreadList {
  return { items, unreadTotal: items.filter((item) => item.unreadCount > 0).length };
}
