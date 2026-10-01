import type { MatchBreakdown } from './matching.js';
import type { ProjectSummary } from './projects.js';
import type { StudentSummary } from './students.js';

/** v0.0.2 direct invitations: a company invites a student to one of its open projects. */

/**
 * 'expired' is derived at read time and never stored: a pending invitation reads as expired when its expiresOn has
 * passed, or the project is closed or past its deadline.
 */
export type InvitationStatus = 'pending' | 'accepted' | 'declined' | 'cancelled' | 'expired';
export type InvitationDeclineReason = 'busy' | 'not_interested' | 'skills_mismatch' | 'other';
/** GET /api/me/invitations `status`: `pending` = pending and not expired; default `all`. */
export type MyInvitationsFilter = 'pending' | 'all';

/** The recruiter who sent the invitation (signs the quoted message). */
export interface InvitationSender {
  readonly fullName: string;
  readonly avatarUrl: string | null;
}

export interface InvitedProject extends ProjectSummary {
  readonly deliverables: readonly string[];
}

/** The signed-in student's open invitation on the project page (ProjectDetails.myInvitation). */
export interface PendingInvitation {
  readonly id: string;
  readonly message: string;
  readonly createdAt: string;
  /** YYYY-MM-DD, last day it can be accepted: the earlier of the stored expiry (invite day + 14) and the deadline. */
  readonly expiresOn: string;
  /** null when the recruiter's account no longer exists. */
  readonly invitedBy: InvitationSender | null;
}

/** GET /api/me/invitations item. */
export interface StudentInvitation {
  readonly id: string;
  /** 'cancelled' reads "Withdrawn by company". */
  readonly status: InvitationStatus;
  /** Plain text, 0–1000 chars. */
  readonly message: string;
  /** When it was sent (or last reopened). */
  readonly createdAt: string;
  /** When the student accepted/declined or the company cancelled; null while pending or expired. */
  readonly respondedAt: string | null;
  /** YYYY-MM-DD, last day it can be accepted: the earlier of the stored expiry (invite day + 14) and the deadline. */
  readonly expiresOn: string;
  /** null when the recruiter's account no longer exists. */
  readonly invitedBy: InvitationSender | null;
  /** `project.company.isVerified === false` shows "Not verified yet" and the safety hint. */
  readonly project: InvitedProject;
  /** The student's own skills and verified evidence vs the project skills. */
  readonly match: MatchBreakdown | null;
  /** Set once accepted. */
  readonly applicationId: string | null;
}

/** An invitation as the inviting company sees it. */
export interface CompanyInvitation {
  readonly id: string;
  readonly status: InvitationStatus;
  readonly message: string;
  readonly createdAt: string;
  readonly respondedAt: string | null;
  /** Same rule as StudentInvitation.expiresOn. */
  readonly expiresOn: string;
  /** Set when the student declined with a reason. */
  readonly declineReason: InvitationDeclineReason | null;
  readonly student: StudentSummary;
  readonly project: { readonly id: string; readonly title: string };
  /** Set once accepted. */
  readonly applicationId: string | null;
}

export interface InvitationQuota {
  /** The company's pending, not expired invitations. */
  readonly pending: number;
  /** Max pending: 5 for unverified companies, 30 for verified ones. */
  readonly limit: number;
  /** Invitations sent or reopened in the last 24 hours. */
  readonly sentLast24h: number;
  /** 20 for unverified companies; null = no daily cap (verified). */
  readonly dailyLimit: number | null;
}

/**
 * Why the InviteModal must disable a project for the requested student, first matching reason wins:
 * `already_applied` (non-withdrawn application), `already_invited` (pending or accepted invitation),
 * `declined` (the student declined it), `reinvite_limit` (cancelled/expired and already reopened once).
 */
export type UnavailableProjectReason = 'already_applied' | 'already_invited' | 'declined' | 'reinvite_limit';

export interface UnavailableProject {
  readonly projectId: string;
  readonly reason: UnavailableProjectReason;
}

/** GET /api/company/invitations */
export interface CompanyInvitationList {
  /** Newest first. */
  readonly items: readonly CompanyInvitation[];
  readonly quota: InvitationQuota;
  /** Only filled when the query has `studentId`; [] otherwise. */
  readonly unavailableProjects: readonly UnavailableProject[];
}

export interface CompanyInvitationQuery {
  readonly projectId?: string;
  readonly studentId?: string;
  /** Filters by the derived status. */
  readonly status?: InvitationStatus;
}

/** POST /api/company/projects/:id/invitations: `message` 0–1000 chars (trimmed, plain text). */
export interface InviteInput {
  readonly studentId: string;
  readonly message: string;
}

/** POST /api/invitations/:id/accept: optional `motivation` 0–2000 chars, stored on the application. */
export interface AcceptInvitationInput {
  readonly motivation?: string;
}

/** POST /api/invitations/:id/decline. `blockCompany` also blocks the company (reuses company blocks). */
export interface DeclineInvitationInput {
  readonly reason?: InvitationDeclineReason;
  readonly blockCompany?: boolean;
}
