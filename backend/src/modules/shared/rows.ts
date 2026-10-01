import type {
  CompanyDetails,
  CompanySummary,
  ProjectStatus,
  ProjectSummary,
  Review,
  Submission,
  TeamSize,
  WorkFormat,
} from '../../types/api.js';

/** Raw row shapes produced by the column lists in `sql.ts`, and their mappers to API DTOs. */

export interface CompanySummaryRow {
  readonly company_id: string;
  readonly company_name: string;
  readonly company_logo_url: string | null;
  readonly company_is_verified: boolean;
  readonly company_industry: string;
}

export interface CompanyDetailsRow extends CompanySummaryRow {
  readonly company_description: string;
  readonly company_website: string;
  readonly company_tagline: string;
  readonly company_headquarters: string;
  readonly company_team_size: TeamSize;
}

export interface ProjectRow {
  readonly project_id: string;
  readonly project_title: string;
  readonly project_category: string;
  readonly project_skills: string[];
  readonly project_duration_weeks: number;
  readonly project_deadline: string;
  readonly project_work_format: WorkFormat;
  readonly project_location: string;
  readonly project_is_paid: boolean;
  readonly project_stipend_usd: number | null;
  readonly project_status: ProjectStatus;
  readonly project_created_at: Date;
}

/** LEFT JOINed, so every column may be null. */
export interface SubmissionRow {
  readonly submission_link_url: string | null;
  readonly submission_notes: string | null;
  readonly submission_submitted_at: Date | null;
}

/** LEFT JOINed, so every column may be null. `rating` is NUMERIC, which pg returns as a string. */
export interface ReviewRow {
  readonly review_rating: string | null;
  readonly review_feedback: string | null;
  readonly review_verified_skills: string[] | null;
  readonly review_created_at: Date | null;
  readonly review_certificate_code: string | null;
}

export function toIso(value: Date): string {
  return value.toISOString();
}

export function toCompanySummary(row: CompanySummaryRow): CompanySummary {
  return {
    id: row.company_id,
    name: row.company_name,
    logoUrl: row.company_logo_url,
    isVerified: row.company_is_verified,
    industry: row.company_industry,
  };
}

export function toCompanyDetails(row: CompanyDetailsRow): CompanyDetails {
  return {
    ...toCompanySummary(row),
    description: row.company_description,
    website: row.company_website,
    tagline: row.company_tagline,
    headquarters: row.company_headquarters,
    teamSize: row.company_team_size,
  };
}

export function toProjectFields(row: ProjectRow): Omit<ProjectSummary, 'company'> {
  return {
    id: row.project_id,
    title: row.project_title,
    category: row.project_category,
    skills: row.project_skills,
    durationWeeks: row.project_duration_weeks,
    deadline: row.project_deadline,
    workFormat: row.project_work_format,
    location: row.project_location,
    isPaid: row.project_is_paid,
    stipendUsd: row.project_stipend_usd,
    status: row.project_status,
    createdAt: toIso(row.project_created_at),
  };
}

export function toProjectSummary(row: ProjectRow & CompanySummaryRow): ProjectSummary {
  return { ...toProjectFields(row), company: toCompanySummary(row) };
}

export function toSubmission(row: SubmissionRow): Submission | null {
  if (row.submission_submitted_at === null) return null;
  return {
    linkUrl: row.submission_link_url ?? '',
    notes: row.submission_notes ?? '',
    submittedAt: toIso(row.submission_submitted_at),
  };
}

export function toReview(row: ReviewRow): Review | null {
  if (row.review_created_at === null || row.review_rating === null) return null;
  return {
    rating: Number(row.review_rating),
    feedback: row.review_feedback ?? '',
    verifiedSkills: row.review_verified_skills ?? [],
    createdAt: toIso(row.review_created_at),
    certificateCode: row.review_certificate_code ?? '',
  };
}
