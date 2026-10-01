import type { CompanyApplicant, RankedApplicant } from './applications.js';
import type { CompanyDetails } from './companies.js';
import type { ProjectDetails, ProjectStatus } from './projects.js';

/** Company console: dashboard, listing rows and the project management page. */

export interface CompanyProjectRow {
  readonly id: string;
  readonly title: string;
  readonly deadline: string;
  readonly status: ProjectStatus;
  readonly applicantCount: number;
  /** Applications still waiting for accept/decline. */
  readonly pendingCount: number;
  /** Submissions waiting for review. */
  readonly submittedCount: number;
  /** v0.0.2: status === 'open' && deadline < today; the console shows "Expired · Extend deadline". */
  readonly isExpired: boolean;
}

export interface CompanyDashboard {
  readonly company: CompanyDetails;
  readonly stats: {
    /** v0.0.2: open listings whose deadline has not passed. */
    readonly activeListings: number;
    readonly totalApplications: number;
    readonly completedVerifications: number;
  };
  /** Open projects, newest first (expired ones included, flagged by isExpired). */
  readonly activeProjects: readonly CompanyProjectRow[];
  /** Latest applications with status 'applied' across all company projects (max 5); v0.0.2: with signals. */
  readonly recentApplicants: readonly RankedApplicant[];
  /** v0.0.2: submitted work across all company projects, oldest submission first, max 5. */
  readonly reviewQueue: readonly CompanyApplicant[];
}

export interface CompanyProjectDetails {
  readonly project: ProjectDetails;
  /** v0.0.2: with signals scored against this project; see docs/api-contract.md for order and the "Left" group. */
  readonly applicants: readonly RankedApplicant[];
}
