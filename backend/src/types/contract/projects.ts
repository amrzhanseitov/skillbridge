import type { ApplicationStatus } from './applications.js';
import type { CompanyDetails, CompanySummary } from './companies.js';
import type { PendingInvitation } from './invitations.js';
import type { MatchBreakdown } from './matching.js';

/** Mirror of `frontend/src/api/contract/projects.ts` (field docs live there). */

export type WorkFormat = 'remote' | 'onsite' | 'hybrid';
export type ProjectStatus = 'open' | 'closed';
export type DurationFilter = 'short' | 'medium' | 'long';
export type PaidFilter = 'paid' | 'unpaid';
export type ProjectSort = 'newest' | 'deadline';

export interface ProjectSummary {
  readonly id: string;
  readonly title: string;
  readonly category: string;
  readonly skills: readonly string[];
  readonly durationWeeks: number;
  readonly deadline: string;
  readonly workFormat: WorkFormat;
  readonly location: string;
  readonly isPaid: boolean;
  readonly stipendUsd: number | null;
  readonly status: ProjectStatus;
  readonly createdAt: string;
  readonly company: CompanySummary;
  /** Only on GET /api/projects items for a student viewer (and on RecommendedProject). */
  readonly match?: MatchBreakdown | null;
}

export interface ProjectDetails extends Omit<ProjectSummary, 'company' | 'match'> {
  readonly description: string;
  readonly deliverables: readonly string[];
  readonly applicantCount: number;
  readonly company: CompanyDetails;
  readonly myApplication: { readonly id: string; readonly status: ApplicationStatus } | null;
  readonly match: MatchBreakdown | null;
  readonly myInvitation: PendingInvitation | null;
}

export interface ProjectListQuery {
  readonly q?: string;
  readonly skill?: string;
  readonly duration?: DurationFilter;
  readonly paid?: PaidFilter;
  readonly format?: WorkFormat;
  readonly sort?: ProjectSort;
  readonly page?: number;
  readonly limit?: number;
}

export interface ProjectFilters {
  readonly skills: readonly string[];
}

export interface UpdateProjectInput {
  readonly status?: ProjectStatus;
  readonly deadline?: string;
  readonly declinePending?: boolean;
}

export interface RecommendedProject extends ProjectSummary {
  readonly match: MatchBreakdown;
}
