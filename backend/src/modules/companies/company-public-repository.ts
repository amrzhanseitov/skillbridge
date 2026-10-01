import type { Queryable } from '../../db/pool.js';
import type { CompanyDetails, CompanyPublicStats, ProjectSummary } from '../../types/api.js';
import {
  type CompanyDetailsRow,
  type CompanySummaryRow,
  type ProjectRow,
  toCompanyDetails,
  toIso,
  toProjectSummary,
} from '../shared/rows.js';
import { COMPANY_DETAILS_COLUMNS, COMPANY_SUMMARY_COLUMNS, PROJECT_COLUMNS } from '../shared/sql.js';

export interface PublicCompany {
  readonly details: CompanyDetails;
  /** `companies.created_at` (ISO). */
  readonly memberSince: string;
}

/** A completed review of a student whose profile is public (the full name never leaves the service). */
export interface PublicReviewRecord {
  readonly projectTitle: string;
  readonly rating: number;
  readonly feedback: string;
  readonly studentFullName: string;
  readonly createdAt: string;
}

export type ReviewStats = Omit<CompanyPublicStats, 'memberSince'>;

/** Read-only queries behind GET /api/companies/:id. `today` is always `todayIsoDate()` (never SQL now()). */
export interface CompanyPublicRepository {
  findCompany(companyId: string): Promise<PublicCompany | null>;
  /** Open listings whose deadline has not passed, newest first. */
  openProjects(companyId: string, today: string, limit: number): Promise<ProjectSummary[]>;
  stats(companyId: string, today: string): Promise<ReviewStats>;
  /** Newest first; only completed applications of students whose profile is public. */
  recentReviews(companyId: string, limit: number): Promise<PublicReviewRecord[]>;
}

interface StatsRow {
  readonly open_projects: number;
  readonly projects_completed: number;
  readonly students_verified: number;
  /** NUMERIC, which pg returns as a string; null before the first review. */
  readonly average_rating: string | null;
}

interface ReviewRecordRow {
  readonly project_title: string;
  readonly rating: string;
  readonly feedback: string;
  readonly student_full_name: string;
  readonly created_at: Date;
}

const OPEN_LISTING = `p.company_id = $1 AND p.status = 'open' AND p.deadline >= $2::date`;

async function findCompany(db: Queryable, companyId: string): Promise<PublicCompany | null> {
  const { rows } = await db.query<CompanyDetailsRow & { company_created_at: Date }>(
    `SELECT ${COMPANY_DETAILS_COLUMNS}, c.created_at AS company_created_at FROM companies c WHERE c.id = $1`,
    [companyId],
  );
  const row = rows[0];
  return row ? { details: toCompanyDetails(row), memberSince: toIso(row.company_created_at) } : null;
}

async function openProjects(db: Queryable, companyId: string, today: string, limit: number): Promise<ProjectSummary[]> {
  const { rows } = await db.query<ProjectRow & CompanySummaryRow>(
    `SELECT ${PROJECT_COLUMNS}, ${COMPANY_SUMMARY_COLUMNS}
     FROM projects p JOIN companies c ON c.id = p.company_id
     WHERE ${OPEN_LISTING}
     ORDER BY p.created_at DESC, p.id DESC
     LIMIT $3`,
    [companyId, today, limit],
  );
  return rows.map(toProjectSummary);
}

async function stats(db: Queryable, companyId: string, today: string): Promise<ReviewStats> {
  const { rows } = await db.query<StatsRow>(
    `SELECT
       (SELECT count(*)::int FROM projects p WHERE ${OPEN_LISTING}) AS open_projects,
       count(r.id)::int AS projects_completed,
       (count(DISTINCT a.student_id) FILTER (WHERE cardinality(r.verified_skills) > 0))::int AS students_verified,
       round(avg(r.rating), 1) AS average_rating
     FROM reviews r
     JOIN applications a ON a.id = r.application_id
     JOIN projects p ON p.id = a.project_id
     WHERE p.company_id = $1`,
    [companyId, today],
  );
  const row = rows[0];
  return {
    openProjects: row?.open_projects ?? 0,
    projectsCompleted: row?.projects_completed ?? 0,
    studentsVerified: row?.students_verified ?? 0,
    averageRatingGiven: row?.average_rating == null ? null : Number(row.average_rating),
  };
}

async function recentReviews(db: Queryable, companyId: string, limit: number): Promise<PublicReviewRecord[]> {
  const { rows } = await db.query<ReviewRecordRow>(
    `SELECT p.title AS project_title, r.rating, r.feedback, u.full_name AS student_full_name, r.created_at
     FROM reviews r
     JOIN applications a ON a.id = r.application_id
     JOIN projects p ON p.id = a.project_id
     JOIN users u ON u.id = a.student_id
     JOIN student_profiles sp ON sp.user_id = a.student_id
     WHERE p.company_id = $1 AND a.status = 'completed' AND sp.profile_visibility = 'public'
     ORDER BY r.created_at DESC, r.id DESC
     LIMIT $2`,
    [companyId, limit],
  );
  return rows.map((row) => ({
    projectTitle: row.project_title,
    rating: Number(row.rating),
    feedback: row.feedback,
    studentFullName: row.student_full_name,
    createdAt: toIso(row.created_at),
  }));
}

/** pg implementation of CompanyPublicRepository. */
export function createCompanyPublicRepository(db: Queryable): CompanyPublicRepository {
  return {
    findCompany: (companyId) => findCompany(db, companyId),
    openProjects: (companyId, today, limit) => openProjects(db, companyId, today, limit),
    stats: (companyId, today) => stats(db, companyId, today),
    recentReviews: (companyId, limit) => recentReviews(db, companyId, limit),
  };
}
