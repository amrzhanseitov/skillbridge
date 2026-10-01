import type { ProjectSummary } from './projects.js';

/** Mirror of `frontend/src/api/contract/companies.ts` (field docs live there). */

export interface CompanySummary {
  readonly id: string;
  readonly name: string;
  readonly logoUrl: string | null;
  readonly isVerified: boolean;
  readonly industry: string;
}

export type TeamSize = '' | '1-10' | '11-50' | '51-200' | '201-1000' | '1000+';

export interface CompanyDetails extends CompanySummary {
  readonly description: string;
  readonly website: string;
  readonly tagline: string;
  readonly headquarters: string;
  readonly teamSize: TeamSize;
}

export interface UpdateCompanyInput {
  readonly name?: string;
  readonly industry?: string;
  readonly description?: string;
  readonly website?: string;
  readonly tagline?: string;
  readonly headquarters?: string;
  readonly teamSize?: TeamSize;
}

export interface CompanyReviewExcerpt {
  readonly projectTitle: string;
  readonly rating: number;
  readonly excerpt: string;
  readonly studentFirstName: string;
  readonly completedAt: string;
}

export interface CompanyPublicStats {
  readonly openProjects: number;
  readonly projectsCompleted: number;
  readonly studentsVerified: number;
  readonly averageRatingGiven: number | null;
  readonly memberSince: string;
}

export interface CompanyPublicProfile {
  readonly company: CompanyDetails;
  readonly stats: CompanyPublicStats;
  readonly openProjects: readonly ProjectSummary[];
  readonly recentReviews: readonly CompanyReviewExcerpt[];
}
