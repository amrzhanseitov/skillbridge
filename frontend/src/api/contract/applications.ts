import type { UserRole } from './common.js';
import type { CompanySummary } from './companies.js';
import type { TalentSignals } from './matching.js';
import type { ProjectSummary } from './projects.js';
import type { StudentSummary } from './students.js';

/** Applications, the v0.0.2 workflow (due dates, change requests, exits, events) and certificates. */

export type ApplicationStatus = 'applied' | 'in_progress' | 'submitted' | 'completed' | 'declined' | 'withdrawn';
export type MyApplicationsTab = 'all' | 'active' | 'submitted' | 'completed';
/** v0.0.2: how the application started ('invitation' = the student accepted a company invitation). */
export type ApplicationSource = 'marketplace' | 'invitation';

export interface Submission {
  readonly linkUrl: string;
  readonly notes: string;
  readonly submittedAt: string;
}

export interface Review {
  readonly rating: number; // 1.0 - 5.0, one decimal
  readonly feedback: string;
  readonly verifiedSkills: readonly string[];
  readonly createdAt: string;
  /** v0.0.2 (certificates, Wave 2 UI): 12-character code of the public certificate at /verify/:code. */
  readonly certificateCode: string;
}

export interface ChangeRequest {
  /** What the company asked to improve (10–2000 chars). */
  readonly note: string;
  readonly requestedAt: string;
}

/** v0.0.2 workflow state, part of both MyApplication and CompanyApplicant. */
export interface ApplicationWorkflowFields {
  readonly source: ApplicationSource;
  /**
   * When the work started (accept, or "Accept & start" on an invitation); null before that. It is kept after the
   * engagement ends, so `declined` + acceptedAt reads "Ended" and `withdrawn` + acceptedAt reads "Left".
   */
  readonly acceptedAt: string | null;
  /** YYYY-MM-DD: accept date + duration, pushed to at least today + 7 by a change request; null before acceptance. */
  readonly dueDate: string | null;
  /** Change requests used so far (max 2). */
  readonly revisionCount: number;
  /** The company's decline or end-engagement reason; '' when none was given. */
  readonly decisionReason: string;
  /** The latest change request while the work is back in progress (in_progress, revisionCount > 0); else null. */
  readonly lastChangeRequest: ChangeRequest | null;
}

export interface MyApplication extends ApplicationWorkflowFields {
  readonly id: string;
  readonly status: ApplicationStatus;
  readonly motivation: string;
  readonly createdAt: string;
  readonly updatedAt: string;
  readonly project: ProjectSummary;
  readonly submission: Submission | null;
  readonly review: Review | null;
}

/** An application as seen by the company that owns the project. */
export interface CompanyApplicant extends ApplicationWorkflowFields {
  readonly id: string;
  readonly status: ApplicationStatus;
  readonly motivation: string;
  readonly createdAt: string;
  readonly updatedAt: string;
  readonly student: StudentSummary;
  readonly project: { readonly id: string; readonly title: string; readonly skills: readonly string[] };
  readonly submission: Submission | null;
  readonly review: Review | null;
}

/**
 * v0.0.2: an applicant with server-computed evidence; `signals.match` is scored against the applicant's own project.
 * The UI shows the match pill only for `applied` applicants (signals for everyone).
 */
export interface RankedApplicant extends CompanyApplicant {
  readonly signals: TalentSignals;
}

export interface ApplyInput {
  readonly motivation: string;
}

export interface SubmitDeliverablesInput {
  readonly linkUrl: string;
  readonly notes: string;
}

export interface ReviewInput {
  readonly rating: number;
  readonly feedback: string;
  /** v0.0.2: every entry must be one of the project's skills (case-insensitive); omitted = all project skills. */
  readonly verifiedSkills: readonly string[];
}

// ---------- workflow actions (v0.0.2) ----------
/** POST /api/applications/:id/decline; the body is optional. `reason` 0–500 chars, shown to the student. */
export interface DeclineInput {
  readonly reason?: string;
}

/** POST /api/applications/:id/request-changes: `note` 10–2000 chars. */
export interface RequestChangesInput {
  readonly note: string;
}

/** POST /api/applications/:id/end: `reason` 10–500 chars, shown to the student. */
export interface EndEngagementInput {
  readonly reason: string;
}

/** POST /api/applications/:id/leave: `reason` 0–500 chars, shown to the company. */
export interface LeaveProjectInput {
  readonly reason?: string;
}

// ---------- activity timeline: GET /api/applications/:id/events (v0.0.2) ----------
export type ApplicationEventType =
  | 'applied'
  | 'invitation_accepted'
  | 'accepted'
  | 'declined'
  | 'withdrawn'
  | 'left'
  | 'submitted'
  | 'resubmitted'
  | 'changes_requested'
  | 'engagement_ended'
  | 'reviewed';

export interface ApplicationEvent {
  readonly id: string;
  readonly type: ApplicationEventType;
  /** The decline/end/leave reason or the change request; '' for the other types. */
  readonly note: string;
  /** null when unknown (events backfilled by migration 008 for pre-v0.0.2 applications). */
  readonly actorRole: UserRole | null;
  readonly createdAt: string;
}

// ---------- certificates: GET /api/certificates/:code (v0.0.2, Wave 2) ----------
export interface CertificateStudent {
  /** Set only while the student's profile is public, so the certificate can link to the passport. */
  readonly id: string | null;
  readonly fullName: string;
}

/** Public, printable proof of one reviewed project (page `/verify/:code`). */
export interface Certificate {
  /** 12 characters, 0–9 and A–F (the review's certificateCode). */
  readonly code: string;
  readonly student: CertificateStudent;
  readonly project: { readonly id: string; readonly title: string; readonly durationWeeks: number };
  readonly company: CompanySummary;
  readonly rating: number;
  readonly feedback: string;
  readonly verifiedSkills: readonly string[];
  /** When the company reviewed the work (ISO). */
  readonly issuedAt: string;
}
