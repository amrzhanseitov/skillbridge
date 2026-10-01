import type { Queryable } from '../../db/pool.js';
import { todayIsoDate } from '../../lib/dates.js';
import { escapeLike } from '../../lib/text.js';
import type {
  ApplicationStatus,
  DurationFilter,
  PaidFilter,
  ProjectDetails,
  ProjectSort,
  ProjectSummary,
  WorkFormat,
} from '../../types/api.js';
import {
  type CompanyDetailsRow,
  type CompanySummaryRow,
  type ProjectRow,
  toCompanyDetails,
  toProjectFields,
  toProjectSummary,
} from '../shared/rows.js';
import { APPLICANT_COUNT, COMPANY_DETAILS_COLUMNS, COMPANY_SUMMARY_COLUMNS, PROJECT_COLUMNS } from '../shared/sql.js';

export interface ProjectSearch {
  readonly q?: string;
  readonly skill?: string;
  readonly duration?: DurationFilter;
  readonly paid?: PaidFilter;
  readonly format?: WorkFormat;
  /** Default `newest`. */
  readonly sort?: ProjectSort;
  /** YYYY-MM-DD; listings whose deadline is before it are hidden. Default: todayIsoDate(). */
  readonly today?: string;
}

export interface PageRequest {
  readonly page: number;
  readonly limit: number;
}

export interface ProjectPage {
  readonly items: readonly ProjectSummary[];
  readonly total: number;
}

/** A project as stored, independent of who is looking at it (the viewer-specific fields are added by services). */
export type ProjectRecord = Omit<ProjectDetails, 'myApplication' | 'match' | 'myInvitation'>;

export interface ViewerApplication {
  readonly id: string;
  readonly status: ApplicationStatus;
}

export interface ProjectRepository {
  /** Open listings whose deadline has not passed (v0.0.2), filtered and sorted. */
  searchOpen(search: ProjectSearch, page: PageRequest): Promise<ProjectPage>;
  /**
   * Distinct skills of open listings whose deadline is not before `today` (default todayIsoDate()), most frequent
   * first (letter case merged).
   */
  openSkillsByFrequency(today?: string): Promise<string[]>;
  findById(projectId: string): Promise<ProjectRecord | null>;
  /** The student's application for the project, ignoring withdrawn ones. */
  findActiveApplication(projectId: string, studentId: string): Promise<ViewerApplication | null>;
}

const DURATION_WEEKS: Record<DurationFilter, { readonly min: number; readonly max: number | null }> = {
  short: { min: 1, max: 3 },
  medium: { min: 4, max: 6 },
  long: { min: 7, max: null },
};

/** Static, fully parameterised filter: a NULL parameter disables its condition; $7 is today (never SQL now()). */
const SEARCH_WHERE = `
  p.status = 'open'
  AND p.deadline >= $7::date
  AND ($1::text IS NULL OR p.title ILIKE $1 OR c.name ILIKE $1 OR p.category ILIKE $1
       OR EXISTS (SELECT 1 FROM unnest(p.skills) AS sk WHERE sk ILIKE $1))
  AND ($2::text IS NULL OR EXISTS (SELECT 1 FROM unnest(p.skills) AS sk WHERE lower(sk) = lower($2)))
  AND ($3::int IS NULL OR p.duration_weeks >= $3)
  AND ($4::int IS NULL OR p.duration_weeks <= $4)
  AND ($5::boolean IS NULL OR p.is_paid = $5)
  AND ($6::text IS NULL OR p.work_format = $6)`;

function searchParams(search: ProjectSearch): readonly unknown[] {
  const weeks = search.duration ? DURATION_WEEKS[search.duration] : null;
  return [
    search.q ? `%${escapeLike(search.q)}%` : null,
    search.skill ?? null,
    weeks?.min ?? null,
    weeks?.max ?? null,
    search.paid ? search.paid === 'paid' : null,
    search.format ?? null,
    search.today ?? todayIsoDate(),
  ];
}

/** Whitelisted ORDER BY clauses; user input only ever selects a key. */
const ORDER_BY: Record<ProjectSort, string> = {
  newest: 'p.created_at DESC, p.id DESC',
  deadline: 'p.deadline ASC, p.created_at DESC, p.id DESC',
};

type DetailsRow = ProjectRow & CompanyDetailsRow & {
  readonly project_description: string;
  readonly project_deliverables: string[];
  readonly applicant_count: number;
};

function toProjectRecord(row: DetailsRow): ProjectRecord {
  return {
    ...toProjectFields(row),
    description: row.project_description,
    deliverables: row.project_deliverables,
    applicantCount: row.applicant_count,
    company: toCompanyDetails(row),
  };
}

async function searchOpen(db: Queryable, search: ProjectSearch, { page, limit }: PageRequest): Promise<ProjectPage> {
  // Sequential on purpose: `db` may be a single transaction client.
  const params = searchParams(search);
  const items = await db.query<ProjectRow & CompanySummaryRow>(
    `SELECT ${PROJECT_COLUMNS}, ${COMPANY_SUMMARY_COLUMNS}
     FROM projects p JOIN companies c ON c.id = p.company_id
     WHERE ${SEARCH_WHERE}
     ORDER BY ${ORDER_BY[search.sort ?? 'newest']}
     LIMIT $8 OFFSET $9`,
    [...params, limit, (page - 1) * limit],
  );
  const count = await db.query<{ total: number }>(
    `SELECT count(*)::int AS total FROM projects p JOIN companies c ON c.id = p.company_id WHERE ${SEARCH_WHERE}`,
    [...params],
  );
  return { items: items.rows.map(toProjectSummary), total: count.rows[0]?.total ?? 0 };
}

async function openSkillsByFrequency(db: Queryable, today: string): Promise<string[]> {
  const { rows } = await db.query<{ name: string }>(
    `SELECT mode() WITHIN GROUP (ORDER BY sk COLLATE "C") AS name
     FROM projects p CROSS JOIN LATERAL unnest(p.skills) AS sk
     WHERE p.status = 'open' AND p.deadline >= $1::date
     GROUP BY lower(sk)
     ORDER BY count(*) DESC, lower(sk) ASC`,
    [today],
  );
  return rows.map((row) => row.name);
}

async function findById(db: Queryable, projectId: string): Promise<ProjectRecord | null> {
  const { rows } = await db.query<DetailsRow>(
    `SELECT ${PROJECT_COLUMNS}, p.description AS project_description, p.deliverables AS project_deliverables,
            ${COMPANY_DETAILS_COLUMNS}, ${APPLICANT_COUNT} AS applicant_count
     FROM projects p JOIN companies c ON c.id = p.company_id
     WHERE p.id = $1`,
    [projectId],
  );
  return rows[0] ? toProjectRecord(rows[0]) : null;
}

async function findActiveApplication(db: Queryable, projectId: string, studentId: string): Promise<ViewerApplication | null> {
  const { rows } = await db.query<ViewerApplication>(
    `SELECT id, status FROM applications
     WHERE project_id = $1 AND student_id = $2 AND status <> 'withdrawn'`,
    [projectId, studentId],
  );
  return rows[0] ? { id: rows[0].id, status: rows[0].status } : null;
}

/** pg implementation of ProjectRepository. */
export function createProjectRepository(db: Queryable): ProjectRepository {
  return {
    searchOpen: (search, page) => searchOpen(db, search, page),
    openSkillsByFrequency: (today) => openSkillsByFrequency(db, today ?? todayIsoDate()),
    findById: (projectId) => findById(db, projectId),
    findActiveApplication: (projectId, studentId) => findActiveApplication(db, projectId, studentId),
  };
}
