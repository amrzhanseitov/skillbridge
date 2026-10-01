import type { ProjectSummary } from './projects.js';

/** Companies: summary and details, profile edits, and the public company page (Wave 2). */

export interface CompanySummary {
  readonly id: string;
  readonly name: string;
  readonly logoUrl: string | null;
  /** Verified companies get the higher invitation quota; unverified ones show "Not verified yet" to students. */
  readonly isVerified: boolean;
  readonly industry: string;
}

/** v0.0.2: self-reported team size; '' = not set. */
export type TeamSize = '' | '1-10' | '11-50' | '51-200' | '201-1000' | '1000+';

export interface CompanyDetails extends CompanySummary {
  readonly description: string;
  readonly website: string;
  /** v0.0.2 (brand, Wave 2 UI): one-line pitch, 0–140 chars; '' when not set. */
  readonly tagline: string;
  /** v0.0.2 (brand, Wave 2 UI): free text such as "San Francisco, CA", 0–80 chars; '' when not set. */
  readonly headquarters: string;
  /** v0.0.2 (brand, Wave 2 UI): '' when not set. */
  readonly teamSize: TeamSize;
}

/** PATCH /api/company/profile. Omitted fields keep their current value. */
export interface UpdateCompanyInput {
  readonly name?: string;
  readonly industry?: string;
  readonly description?: string;
  readonly website?: string;
  /** v0.0.2: 0–140 chars (trimmed). */
  readonly tagline?: string;
  /** v0.0.2: 0–80 chars (trimmed). */
  readonly headquarters?: string;
  /** v0.0.2 */
  readonly teamSize?: TeamSize;
}

// ---------- public company page: GET /api/companies/:id (v0.0.2, Wave 2) ----------
export interface CompanyReviewExcerpt {
  readonly projectTitle: string;
  readonly rating: number;
  /** First 160 characters of the review feedback. */
  readonly excerpt: string;
  /** First name only; only students whose profile is public are quoted. */
  readonly studentFirstName: string;
  /** When the review was written (ISO). */
  readonly completedAt: string;
}

export interface CompanyPublicStats {
  /** Open listings whose deadline has not passed (may exceed the 12 listed). */
  readonly openProjects: number;
  /** Reviews the company has written. */
  readonly projectsCompleted: number;
  /** Distinct students with at least one skill verified by this company. */
  readonly studentsVerified: number;
  /** Average rating the company gave (one decimal); null before its first review. */
  readonly averageRatingGiven: number | null;
  /** When the company joined (ISO). */
  readonly memberSince: string;
}

export interface CompanyPublicProfile {
  readonly company: CompanyDetails;
  readonly stats: CompanyPublicStats;
  /** Open listings whose deadline has not passed, newest first, max 12. */
  readonly openProjects: readonly ProjectSummary[];
  /** Latest reviews by this company, max 3, only of students with a public profile. */
  readonly recentReviews: readonly CompanyReviewExcerpt[];
}
