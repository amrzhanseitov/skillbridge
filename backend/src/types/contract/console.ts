import type { CompanyApplicant, RankedApplicant } from './applications.js';
import type { CompanyDetails } from './companies.js';
import type { ProjectDetails, ProjectStatus } from './projects.js';

/** Mirror of `frontend/src/api/contract/console.ts` (field docs live there). */

export interface CompanyProjectRow {
  readonly id: string;
  readonly title: string;
  readonly deadline: string;
  readonly status: ProjectStatus;
  readonly applicantCount: number;
  readonly pendingCount: number;
  readonly submittedCount: number;
  readonly isExpired: boolean;
}

export interface CompanyDashboard {
  readonly company: CompanyDetails;
  readonly stats: {
    readonly activeListings: number;
    readonly totalApplications: number;
    readonly completedVerifications: number;
  };
  readonly activeProjects: readonly CompanyProjectRow[];
  readonly recentApplicants: readonly RankedApplicant[];
  readonly reviewQueue: readonly CompanyApplicant[];
}

export interface CompanyProjectDetails {
  readonly project: ProjectDetails;
  readonly applicants: readonly RankedApplicant[];
}
