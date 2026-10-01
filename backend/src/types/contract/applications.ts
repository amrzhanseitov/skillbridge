import type { UserRole } from './common.js';
import type { CompanySummary } from './companies.js';
import type { TalentSignals } from './matching.js';
import type { ProjectSummary } from './projects.js';
import type { StudentSummary } from './students.js';

/** Mirror of `frontend/src/api/contract/applications.ts` (field docs live there). */

export type ApplicationStatus = 'applied' | 'in_progress' | 'submitted' | 'completed' | 'declined' | 'withdrawn';
export type MyApplicationsTab = 'all' | 'active' | 'submitted' | 'completed';
export type ApplicationSource = 'marketplace' | 'invitation';

export interface Submission {
  readonly linkUrl: string;
  readonly notes: string;
  readonly submittedAt: string;
}

export interface Review {
  readonly rating: number;
  readonly feedback: string;
  readonly verifiedSkills: readonly string[];
  readonly createdAt: string;
  readonly certificateCode: string;
}

export interface ChangeRequest {
  readonly note: string;
  readonly requestedAt: string;
}

export interface ApplicationWorkflowFields {
  readonly source: ApplicationSource;
  readonly acceptedAt: string | null;
  readonly dueDate: string | null;
  readonly revisionCount: number;
  readonly decisionReason: string;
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

export interface RankedApplicant extends CompanyApplicant {
  readonly signals: TalentSignals;
}

export interface DeclineInput {
  readonly reason?: string;
}

export interface RequestChangesInput {
  readonly note: string;
}

export interface EndEngagementInput {
  readonly reason: string;
}

export interface LeaveProjectInput {
  readonly reason?: string;
}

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
  readonly note: string;
  readonly actorRole: UserRole | null;
  readonly createdAt: string;
}

export interface CertificateStudent {
  readonly id: string | null;
  readonly fullName: string;
}

export interface Certificate {
  readonly code: string;
  readonly student: CertificateStudent;
  readonly project: { readonly id: string; readonly title: string; readonly durationWeeks: number };
  readonly company: CompanySummary;
  readonly rating: number;
  readonly feedback: string;
  readonly verifiedSkills: readonly string[];
  readonly issuedAt: string;
}
