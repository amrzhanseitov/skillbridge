import type { ApplicationStatus } from './applications.js';
import type { CompanyDetails, CompanySummary } from './companies.js';
import type { PendingInvitation } from './invitations.js';
import type { MatchBreakdown } from './matching.js';

/** Marketplace listings, project details, recommendations and listing edits. */

export type WorkFormat = 'remote' | 'onsite' | 'hybrid';
export type ProjectStatus = 'open' | 'closed';
export type DurationFilter = 'short' | 'medium' | 'long'; // 1-3, 4-6, 7+ weeks
export type PaidFilter = 'paid' | 'unpaid';
/** v0.0.2 marketplace order: `newest` (default) or `deadline` (closing soonest first, then newest). */
export type ProjectSort = 'newest' | 'deadline';

export interface ProjectSummary {
  readonly id: string;
  readonly title: string;
  readonly category: string;
  readonly skills: readonly string[];
  readonly durationWeeks: number;
  readonly deadline: string; // YYYY-MM-DD
  readonly workFormat: WorkFormat;
  /** Free text such as "SF"; rendered as "Hybrid (SF)" / "On-site (Berlin)". */
  readonly location: string;
  readonly isPaid: boolean;
  readonly stipendUsd: number | null;
  readonly status: ProjectStatus;
  readonly createdAt: string;
  readonly company: CompanySummary;
  /**
   * v0.0.2: the signed-in student's fit (per-card match chip). Present only on GET /api/projects items when the
   * viewer is a student (and always on RecommendedProject); absent for anonymous visitors, companies and every
   * other payload that embeds a ProjectSummary. null only when the project lists no skills.
   */
  readonly match?: MatchBreakdown | null;
}

export interface ProjectDetails extends Omit<ProjectSummary, 'company' | 'match'> {
  readonly description: string;
  readonly deliverables: readonly string[];
  readonly applicantCount: number;
  readonly company: CompanyDetails;
  /** The signed-in student's application for this project (null when none, anonymous, or company). */
  readonly myApplication: { readonly id: string; readonly status: ApplicationStatus } | null;
  /** v0.0.2: the signed-in student's fit ("Your fit" card); null for anonymous visitors and companies. */
  readonly match: MatchBreakdown | null;
  /**
   * v0.0.2: the signed-in student's open invitation to this project (pending and not expired). While set, the
   * page shows the "{Company} invited you" banner instead of Apply. null otherwise, and for anonymous visitors
   * and companies.
   */
  readonly myInvitation: PendingInvitation | null;
}

export interface ProjectListQuery {
  readonly q?: string;
  readonly skill?: string;
  readonly duration?: DurationFilter;
  readonly paid?: PaidFilter;
  readonly format?: WorkFormat;
  /** v0.0.2; default `newest`. */
  readonly sort?: ProjectSort;
  readonly page?: number;
  readonly limit?: number;
}

export interface ProjectFilters {
  /** Distinct skills across open listings whose deadline has not passed (v0.0.2), most frequent first. */
  readonly skills: readonly string[];
}

export interface CreateProjectInput {
  readonly title: string;
  readonly category?: string;
  readonly description: string;
  readonly skills: readonly string[];
  readonly deliverables: readonly string[];
  readonly durationWeeks: number;
  readonly deadline: string; // YYYY-MM-DD, must be in the future
  readonly workFormat: WorkFormat;
  readonly location?: string;
  readonly isPaid: boolean;
  /** Required (> 0) when isPaid is true; ignored otherwise. */
  readonly stipendUsd?: number | null;
}

/** v0.0.2: PATCH /api/company/projects/:id. At least one of `status` or `deadline` is required. */
export interface UpdateProjectInput {
  readonly status?: ProjectStatus;
  /** YYYY-MM-DD, after today: extends (or moves) the application deadline. */
  readonly deadline?: string;
  /** Only together with status 'closed': declines every 'applied' application ("position filled"). */
  readonly declinePending?: boolean;
}

/** v0.0.2: GET /api/projects/recommended item: an open listing that fits the student (score ≥ 40). */
export interface RecommendedProject extends ProjectSummary {
  readonly match: MatchBreakdown;
}
