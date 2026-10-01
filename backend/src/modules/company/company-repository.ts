import type { Queryable } from '../../db/pool.js';
import { todayIsoDate } from '../../lib/dates.js';
import type {
  CompanyDashboard,
  CompanyDetails,
  CompanyProjectRow,
  ProjectStatus,
  TeamSize,
  WorkFormat,
} from '../../types/api.js';
import { type CompanyDetailsRow, toCompanyDetails } from '../shared/rows.js';
import { COMPANY_DETAILS_COLUMNS } from '../shared/sql.js';

export interface NewProject {
  readonly title: string;
  readonly category: string;
  readonly description: string;
  readonly skills: readonly string[];
  readonly deliverables: readonly string[];
  readonly durationWeeks: number;
  readonly deadline: string;
  readonly workFormat: WorkFormat;
  readonly location: string;
  readonly isPaid: boolean;
  readonly stipendUsd: number | null;
}

/** Fields left undefined keep their current value. */
export interface CompanyChanges {
  readonly name?: string;
  readonly industry?: string;
  readonly description?: string;
  readonly website?: string;
  readonly tagline?: string;
  readonly headquarters?: string;
  readonly teamSize?: TeamSize;
}

export type CompanyStats = CompanyDashboard['stats'];

export interface CompanyRepository {
  findDetails(companyId: string): Promise<CompanyDetails | null>;
  stats(companyId: string): Promise<CompanyStats>;
  /** The company's projects, newest first, with applicant counters. */
  projectRows(companyId: string, options: { readonly onlyOpen: boolean }): Promise<CompanyProjectRow[]>;
  insertProject(companyId: string, project: NewProject): Promise<string>;
  update(companyId: string, changes: CompanyChanges): Promise<void>;
}

interface StatsRow {
  readonly active_listings: number;
  readonly total_applications: number;
  readonly completed_verifications: number;
}

interface ProjectCountersRow {
  readonly id: string;
  readonly title: string;
  readonly deadline: string;
  readonly status: ProjectStatus;
  readonly applicant_count: number;
  readonly pending_count: number;
  readonly submitted_count: number;
}

function toProjectRow(row: ProjectCountersRow, today: string): CompanyProjectRow {
  return {
    id: row.id,
    title: row.title,
    deadline: row.deadline,
    status: row.status,
    applicantCount: row.applicant_count,
    pendingCount: row.pending_count,
    submittedCount: row.submitted_count,
    isExpired: row.status === 'open' && row.deadline < today,
  };
}

async function findDetails(db: Queryable, companyId: string): Promise<CompanyDetails | null> {
  const { rows } = await db.query<CompanyDetailsRow>(`SELECT ${COMPANY_DETAILS_COLUMNS} FROM companies c WHERE c.id = $1`, [
    companyId,
  ]);
  return rows[0] ? toCompanyDetails(rows[0]) : null;
}

async function stats(db: Queryable, companyId: string): Promise<CompanyStats> {
  const { rows } = await db.query<StatsRow>(
    `SELECT
       (SELECT count(*)::int FROM projects p
         WHERE p.company_id = $1 AND p.status = 'open' AND p.deadline >= $2::date) AS active_listings,
       (SELECT count(*)::int FROM applications a JOIN projects p ON p.id = a.project_id
         WHERE p.company_id = $1 AND a.status <> 'withdrawn') AS total_applications,
       (SELECT count(*)::int FROM reviews r
         JOIN applications a ON a.id = r.application_id
         JOIN projects p ON p.id = a.project_id
         WHERE p.company_id = $1) AS completed_verifications`,
    [companyId, todayIsoDate()],
  );
  const row = rows[0];
  return {
    activeListings: row?.active_listings ?? 0,
    totalApplications: row?.total_applications ?? 0,
    completedVerifications: row?.completed_verifications ?? 0,
  };
}

async function projectRows(
  db: Queryable,
  companyId: string,
  { onlyOpen }: { readonly onlyOpen: boolean },
): Promise<CompanyProjectRow[]> {
  const { rows } = await db.query<ProjectCountersRow>(
    `SELECT p.id, p.title, to_char(p.deadline, 'YYYY-MM-DD') AS deadline, p.status,
            (count(a.id) FILTER (WHERE a.status <> 'withdrawn'))::int AS applicant_count,
            (count(a.id) FILTER (WHERE a.status = 'applied'))::int AS pending_count,
            (count(a.id) FILTER (WHERE a.status = 'submitted'))::int AS submitted_count
     FROM projects p LEFT JOIN applications a ON a.project_id = p.id
     WHERE p.company_id = $1 AND (NOT $2::boolean OR p.status = 'open')
     GROUP BY p.id
     ORDER BY p.created_at DESC, p.id DESC`,
    [companyId, onlyOpen],
  );
  const today = todayIsoDate();
  return rows.map((row) => toProjectRow(row, today));
}

async function insertProject(db: Queryable, companyId: string, project: NewProject): Promise<string> {
  const { rows } = await db.query<{ id: string }>(
    `INSERT INTO projects (company_id, title, category, description, skills, deliverables, duration_weeks,
                           deadline, work_format, location, is_paid, stipend_usd)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
     RETURNING id`,
    [
      companyId,
      project.title,
      project.category,
      project.description,
      [...project.skills],
      [...project.deliverables],
      project.durationWeeks,
      project.deadline,
      project.workFormat,
      project.location,
      project.isPaid,
      project.stipendUsd,
    ],
  );
  const id = rows[0]?.id;
  if (!id) throw new Error('Project insert returned no id');
  return id;
}

async function updateCompany(db: Queryable, companyId: string, changes: CompanyChanges): Promise<void> {
  await db.query(
    `UPDATE companies
     SET name = COALESCE($2, name), industry = COALESCE($3, industry),
         description = COALESCE($4, description), website = COALESCE($5, website),
         tagline = COALESCE($6, tagline), headquarters = COALESCE($7, headquarters),
         team_size = COALESCE($8, team_size), updated_at = now()
     WHERE id = $1`,
    [
      companyId,
      changes.name ?? null,
      changes.industry ?? null,
      changes.description ?? null,
      changes.website ?? null,
      changes.tagline ?? null,
      changes.headquarters ?? null,
      changes.teamSize ?? null,
    ],
  );
}

/** pg implementation of CompanyRepository. */
export function createCompanyRepository(db: Queryable): CompanyRepository {
  return {
    findDetails: (companyId) => findDetails(db, companyId),
    stats: (companyId) => stats(db, companyId),
    projectRows: (companyId, options) => projectRows(db, companyId, options),
    insertProject: (companyId, project) => insertProject(db, companyId, project),
    update: (companyId, changes) => updateCompany(db, companyId, changes),
  };
}
