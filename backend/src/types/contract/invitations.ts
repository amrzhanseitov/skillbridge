import type { MatchBreakdown } from './matching.js';
import type { ProjectSummary } from './projects.js';
import type { StudentSummary } from './students.js';

/** Mirror of `frontend/src/api/contract/invitations.ts` (field docs live there). */

export type InvitationStatus = 'pending' | 'accepted' | 'declined' | 'cancelled' | 'expired';
export type InvitationDeclineReason = 'busy' | 'not_interested' | 'skills_mismatch' | 'other';
export type MyInvitationsFilter = 'pending' | 'all';

export interface InvitationSender {
  readonly fullName: string;
  readonly avatarUrl: string | null;
}

export interface InvitedProject extends ProjectSummary {
  readonly deliverables: readonly string[];
}

export interface PendingInvitation {
  readonly id: string;
  readonly message: string;
  readonly createdAt: string;
  readonly expiresOn: string;
  readonly invitedBy: InvitationSender | null;
}

export interface StudentInvitation {
  readonly id: string;
  readonly status: InvitationStatus;
  readonly message: string;
  readonly createdAt: string;
  readonly respondedAt: string | null;
  readonly expiresOn: string;
  readonly invitedBy: InvitationSender | null;
  readonly project: InvitedProject;
  readonly match: MatchBreakdown | null;
  readonly applicationId: string | null;
}

export interface CompanyInvitation {
  readonly id: string;
  readonly status: InvitationStatus;
  readonly message: string;
  readonly createdAt: string;
  readonly respondedAt: string | null;
  readonly expiresOn: string;
  readonly declineReason: InvitationDeclineReason | null;
  readonly student: StudentSummary;
  readonly project: { readonly id: string; readonly title: string };
  readonly applicationId: string | null;
}

export interface InvitationQuota {
  readonly pending: number;
  readonly limit: number;
  readonly sentLast24h: number;
  readonly dailyLimit: number | null;
}

export type UnavailableProjectReason = 'already_applied' | 'already_invited' | 'declined' | 'reinvite_limit';

export interface UnavailableProject {
  readonly projectId: string;
  readonly reason: UnavailableProjectReason;
}

export interface CompanyInvitationList {
  readonly items: readonly CompanyInvitation[];
  readonly quota: InvitationQuota;
  readonly unavailableProjects: readonly UnavailableProject[];
}

export interface CompanyInvitationQuery {
  readonly projectId?: string;
  readonly studentId?: string;
  readonly status?: InvitationStatus;
}

export interface InviteInput {
  readonly studentId: string;
  readonly message: string;
}

export interface AcceptInvitationInput {
  readonly motivation?: string;
}

export interface DeclineInvitationInput {
  readonly reason?: InvitationDeclineReason;
  readonly blockCompany?: boolean;
}
