import type { ApplicationStatus } from './applications.js';
import type { UserRole } from './common.js';
import type { CompanySummary } from './companies.js';

/** Mirror of `frontend/src/api/contract/messages.ts` (field docs live there). */

export interface ThreadCounterpart {
  readonly name: string;
  readonly avatarUrl: string | null;
  readonly role: UserRole;
  readonly studentId: string | null;
  readonly company: CompanySummary | null;
}

export interface ThreadMessage {
  readonly id: string;
  readonly body: string;
  readonly createdAt: string;
  readonly mine: boolean;
  readonly senderRole: UserRole;
  readonly senderName: string;
  readonly senderAvatarUrl: string | null;
}

export interface MessageThread {
  readonly applicationId: string;
  readonly applicationStatus: ApplicationStatus;
  readonly project: { readonly id: string; readonly title: string };
  readonly counterpart: ThreadCounterpart;
  readonly items: readonly ThreadMessage[];
  readonly canSend: boolean;
  readonly readOnlyReason: string | null;
}

export interface ThreadLastMessage {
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
  readonly unreadCount: number;
}

export interface ThreadList {
  readonly items: readonly ThreadSummary[];
  readonly unreadTotal: number;
}

export interface SendMessageInput {
  readonly body: string;
}

export interface ReportMessageInput {
  readonly reason: string;
}
