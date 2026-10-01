import type { Queryable } from '../../db/pool.js';
import type {
  ApplicationSource,
  ApplicationStatus,
  CompanyApplicant,
  MyApplication,
  ProjectStatus,
} from '../../types/api.js';
import { APPLICANT_STATUS_ORDER } from './application-rules.js';
import {
  APPLICANT_SELECT,
  type ApplicantRow,
  MY_APPLICATION_SELECT,
  type MyApplicationRow,
  toCompanyApplicant,
  toMyApplication,
} from './application-rows.js';

/** Everything needed to authorise and perform a workflow action on one application. */
export interface ApplicationState {
  readonly id: string;
  readonly status: ApplicationStatus;
  readonly studentId: string;
  readonly studentName: string;
  readonly projectId: string;
  readonly projectTitle: string;
  readonly projectSkills: readonly string[];
  readonly companyId: string;
  readonly companyName: string;
  readonly companyOwnerId: string | null;
  readonly durationWeeks: number;
  readonly revisionCount: number;
  /** YYYY-MM-DD; null before the work started. */
  readonly dueDate: string | null;
  readonly source: ApplicationSource;
  /** ISO timestamp of accept / "Accept & start"; kept after the engagement ends. */
  readonly acceptedAt: string | null;
  /** ISO timestamp of the company review; null until completed. */
  readonly reviewedAt: string | null;
}

export interface ApplyTarget {
  readonly id: string;
  readonly title: string;
  readonly status: ProjectStatus;
  readonly deadline: string;
  readonly durationWeeks: number;
  readonly companyName: string;
  readonly companyOwnerId: string | null;
}

/** How the work started: accept (marketplace) or "Accept & start" on an invitation. */
export interface StartedWork {
  readonly source: ApplicationSource;
  /** YYYY-MM-DD, usually `dueDateFor(todayIsoDate(), durationWeeks)`. */
  readonly dueDate: string;
}

export interface ListMineOptions {
  readonly includeLeft?: boolean;
}

export interface NewReview {
  readonly rating: number;
  readonly feedback: string;
  readonly verifiedSkills: readonly string[];
}

export interface ApplicationRepository {
  /** Share-locks the project row so it cannot be closed while the application is being created. */
  findApplyTarget(projectId: string): Promise<ApplyTarget | null>;
  /** Locks the student's existing application for the project, if any. */
  lockExisting(projectId: string, studentId: string): Promise<{ id: string; status: ApplicationStatus } | null>;
  create(projectId: string, studentId: string, motivation: string): Promise<string>;
  /** Turns a withdrawn application back into a fresh `applied` one (the v0.0.2 workflow fields are reset). */
  reactivate(applicationId: string, motivation: string): Promise<void>;
  /** Sets `in_progress` with `accepted_at = now()`, the source and the due date (accept, invitation accept). */
  markStarted(applicationId: string, work: StartedWork): Promise<void>;
  /**
   * Declines every `applied` application of the project with `reason` as `decision_reason` (closing a listing);
   * returns their new states, oldest application first. Callers write the events and notifications.
   */
  declineAllApplied(projectId: string, reason: string): Promise<ApplicationState[]>;
  findState(applicationId: string, options: { readonly lock: boolean }): Promise<ApplicationState | null>;
  setStatus(applicationId: string, status: ApplicationStatus): Promise<void>;
  /** Sets the status together with the company's `decision_reason` (decline, end engagement). */
  setDecision(applicationId: string, status: ApplicationStatus, reason: string): Promise<void>;
  /** Back to `in_progress`: one more revision round and `due_date = GREATEST(due_date, minDueDate)`. */
  markChangesRequested(applicationId: string, minDueDate: string): Promise<void>;
  /** True when a pending invitation for (project, student) is still open on `today` (YYYY-MM-DD). */
  hasOpenInvitation(projectId: string, studentId: string, today: string): Promise<boolean>;
  /** Row-locks the student (FOR NO KEY UPDATE) so per-student quotas cannot be raced; call inside a transaction. */
  lockStudent(studentId: string): Promise<void>;
  /** The student's applications waiting for a decision (`applied`). */
  countPending(studentId: string): Promise<number>;
  saveSubmission(applicationId: string, submission: { linkUrl: string; notes: string }): Promise<void>;
  saveReview(applicationId: string, review: NewReview): Promise<void>;
  findMine(applicationId: string): Promise<MyApplication | null>;
  /** With `includeLeft`, also the withdrawn applications whose work had started ("Left" rows of the `all` tab). */
  listMine(studentId: string, statuses: readonly ApplicationStatus[], options?: ListMineOptions): Promise<MyApplication[]>;
  findApplicant(applicationId: string): Promise<CompanyApplicant | null>;
  /** Applicants of a project in console order: non-withdrawn ones, then those who left after starting ("Left"). */
  listProjectApplicants(projectId: string): Promise<CompanyApplicant[]>;
  /** Latest `applied` applications across a company's projects. */
  listRecentApplicants(companyId: string, limit: number): Promise<CompanyApplicant[]>;
}

interface StateRow {
  readonly id: string;
  readonly status: ApplicationStatus;
  readonly student_id: string;
  readonly student_name: string;
  readonly project_id: string;
  readonly project_title: string;
  readonly project_skills: string[];
  readonly company_id: string;
  readonly company_name: string;
  readonly company_owner_id: string | null;
  readonly duration_weeks: number;
  readonly revision_count: number;
  readonly due_date: string | null;
  readonly source: ApplicationSource;
  readonly accepted_at: Date | null;
  readonly reviewed_at: Date | null;
}

function toState(row: StateRow): ApplicationState {
  return {
    id: row.id,
    status: row.status,
    studentId: row.student_id,
    studentName: row.student_name,
    projectId: row.project_id,
    projectTitle: row.project_title,
    projectSkills: row.project_skills,
    companyId: row.company_id,
    companyName: row.company_name,
    companyOwnerId: row.company_owner_id,
    durationWeeks: row.duration_weeks,
    revisionCount: row.revision_count,
    dueDate: row.due_date,
    source: row.source,
    acceptedAt: row.accepted_at ? row.accepted_at.toISOString() : null,
    reviewedAt: row.reviewed_at ? row.reviewed_at.toISOString() : null,
  };
}

const STATE_FROM = `
  SELECT a.id, a.status, a.student_id, u.full_name AS student_name,
         p.id AS project_id, p.title AS project_title, p.skills AS project_skills,
         c.id AS company_id, c.name AS company_name, c.owner_id AS company_owner_id,
         p.duration_weeks, a.revision_count, to_char(a.due_date, 'YYYY-MM-DD') AS due_date, a.source,
         a.accepted_at, r.created_at AS reviewed_at
  FROM applications a
  JOIN users u ON u.id = a.student_id
  JOIN projects p ON p.id = a.project_id
  JOIN companies c ON c.id = p.company_id
  LEFT JOIN reviews r ON r.application_id = a.id`;

async function findApplyTarget(db: Queryable, projectId: string): Promise<ApplyTarget | null> {
  const { rows } = await db.query<ApplyTarget>(
    `SELECT p.id, p.title, p.status, to_char(p.deadline, 'YYYY-MM-DD') AS deadline,
            p.duration_weeks AS "durationWeeks", c.name AS "companyName", c.owner_id AS "companyOwnerId"
     FROM projects p JOIN companies c ON c.id = p.company_id WHERE p.id = $1
     FOR SHARE OF p`,
    [projectId],
  );
  return rows[0] ?? null;
}

async function lockExisting(
  db: Queryable,
  projectId: string,
  studentId: string,
): Promise<{ id: string; status: ApplicationStatus } | null> {
  const { rows } = await db.query<{ id: string; status: ApplicationStatus }>(
    'SELECT id, status FROM applications WHERE project_id = $1 AND student_id = $2 FOR UPDATE',
    [projectId, studentId],
  );
  return rows[0] ?? null;
}

async function insertApplication(db: Queryable, projectId: string, studentId: string, motivation: string): Promise<string> {
  const { rows } = await db.query<{ id: string }>(
    'INSERT INTO applications (project_id, student_id, motivation) VALUES ($1, $2, $3) RETURNING id',
    [projectId, studentId, motivation],
  );
  const id = rows[0]?.id;
  if (!id) throw new Error('Application insert returned no id');
  return id;
}

async function reactivate(db: Queryable, applicationId: string, motivation: string): Promise<void> {
  await db.query('DELETE FROM submissions WHERE application_id = $1', [applicationId]);
  await db.query('DELETE FROM reviews WHERE application_id = $1', [applicationId]);
  await db.query(
    `UPDATE applications
     SET status = 'applied', motivation = $2, created_at = now(), updated_at = now(),
         source = 'marketplace', accepted_at = NULL, due_date = NULL, revision_count = 0, decision_reason = ''
     WHERE id = $1`,
    [applicationId, motivation],
  );
}

async function markStarted(db: Queryable, applicationId: string, { source, dueDate }: StartedWork): Promise<void> {
  await db.query(
    `UPDATE applications
     SET status = 'in_progress', source = $2, accepted_at = now(), due_date = $3, updated_at = now()
     WHERE id = $1`,
    [applicationId, source, dueDate],
  );
}

async function declineAllApplied(db: Queryable, projectId: string, reason: string): Promise<ApplicationState[]> {
  const declined = await db.query<{ id: string }>(
    `UPDATE applications SET status = 'declined', decision_reason = $2, updated_at = now()
     WHERE project_id = $1 AND status = 'applied'
     RETURNING id`,
    [projectId, reason],
  );
  if (declined.rows.length === 0) return [];
  const { rows } = await db.query<StateRow>(
    `${STATE_FROM} WHERE a.id = ANY($1::uuid[]) ORDER BY a.created_at ASC, a.id ASC`,
    [declined.rows.map((row) => row.id)],
  );
  return rows.map(toState);
}

async function findState(
  db: Queryable,
  applicationId: string,
  { lock }: { readonly lock: boolean },
): Promise<ApplicationState | null> {
  const { rows } = await db.query<StateRow>(`${STATE_FROM} WHERE a.id = $1${lock ? ' FOR UPDATE OF a' : ''}`, [
    applicationId,
  ]);
  return rows[0] ? toState(rows[0]) : null;
}

async function setStatus(db: Queryable, applicationId: string, status: ApplicationStatus): Promise<void> {
  await db.query('UPDATE applications SET status = $2, updated_at = now() WHERE id = $1', [applicationId, status]);
}

async function setDecision(db: Queryable, applicationId: string, status: ApplicationStatus, reason: string): Promise<void> {
  await db.query('UPDATE applications SET status = $2, decision_reason = $3, updated_at = now() WHERE id = $1', [
    applicationId,
    status,
    reason,
  ]);
}

async function markChangesRequested(db: Queryable, applicationId: string, minDueDate: string): Promise<void> {
  await db.query(
    `UPDATE applications
     SET status = 'in_progress', revision_count = revision_count + 1,
         due_date = GREATEST(due_date, $2::date), updated_at = now()
     WHERE id = $1`,
    [applicationId, minDueDate],
  );
}

/** The project itself is checked by `assertAcceptsApplications`, so only the invitation's own expiry matters. */
async function hasOpenInvitation(db: Queryable, projectId: string, studentId: string, today: string): Promise<boolean> {
  const { rows } = await db.query(
    `SELECT 1 FROM project_invitations
     WHERE project_id = $1 AND student_id = $2 AND status = 'pending' AND expires_on >= $3::date`,
    [projectId, studentId, today],
  );
  return rows.length > 0;
}

async function lockStudent(db: Queryable, studentId: string): Promise<void> {
  await db.query('SELECT 1 FROM users WHERE id = $1 FOR NO KEY UPDATE', [studentId]);
}

async function countPending(db: Queryable, studentId: string): Promise<number> {
  const { rows } = await db.query<{ n: number }>(
    `SELECT count(*)::int AS n FROM applications WHERE student_id = $1 AND status = 'applied'`,
    [studentId],
  );
  return rows[0]?.n ?? 0;
}

async function saveSubmission(
  db: Queryable,
  applicationId: string,
  { linkUrl, notes }: { readonly linkUrl: string; readonly notes: string },
): Promise<void> {
  await db.query(
    `INSERT INTO submissions (application_id, link_url, notes) VALUES ($1, $2, $3)
     ON CONFLICT (application_id)
     DO UPDATE SET link_url = EXCLUDED.link_url, notes = EXCLUDED.notes, submitted_at = now()`,
    [applicationId, linkUrl, notes],
  );
}

async function saveReview(db: Queryable, applicationId: string, review: NewReview): Promise<void> {
  await db.query('INSERT INTO reviews (application_id, rating, feedback, verified_skills) VALUES ($1, $2, $3, $4)', [
    applicationId,
    review.rating,
    review.feedback,
    [...review.verifiedSkills],
  ]);
}

async function findMine(db: Queryable, applicationId: string): Promise<MyApplication | null> {
  const { rows } = await db.query<MyApplicationRow>(`${MY_APPLICATION_SELECT} WHERE a.id = $1`, [applicationId]);
  return rows[0] ? toMyApplication(rows[0]) : null;
}

async function listMine(
  db: Queryable,
  studentId: string,
  statuses: readonly ApplicationStatus[],
  { includeLeft = false }: ListMineOptions,
): Promise<MyApplication[]> {
  const { rows } = await db.query<MyApplicationRow>(
    `${MY_APPLICATION_SELECT}
     WHERE a.student_id = $1
       AND (a.status = ANY($2::text[]) OR ($3::boolean AND a.status = 'withdrawn' AND a.accepted_at IS NOT NULL))
     ORDER BY a.updated_at DESC, a.id DESC`,
    [studentId, [...statuses], includeLeft],
  );
  return rows.map(toMyApplication);
}

async function findApplicant(db: Queryable, applicationId: string): Promise<CompanyApplicant | null> {
  const { rows } = await db.query<ApplicantRow>(`${APPLICANT_SELECT} WHERE a.id = $1`, [applicationId]);
  return rows[0] ? toCompanyApplicant(rows[0]) : null;
}

async function listProjectApplicants(db: Queryable, projectId: string): Promise<CompanyApplicant[]> {
  const { rows } = await db.query<ApplicantRow>(
    `${APPLICANT_SELECT}
     WHERE a.project_id = $1 AND (a.status <> 'withdrawn' OR a.accepted_at IS NOT NULL)
     ORDER BY array_position($2::text[], a.status), a.created_at DESC, a.id DESC`,
    [projectId, [...APPLICANT_STATUS_ORDER]],
  );
  return rows.map(toCompanyApplicant);
}

async function listRecentApplicants(db: Queryable, companyId: string, limit: number): Promise<CompanyApplicant[]> {
  const { rows } = await db.query<ApplicantRow>(
    `${APPLICANT_SELECT}
     WHERE p.company_id = $1 AND a.status = 'applied'
     ORDER BY a.created_at DESC, a.id DESC
     LIMIT $2`,
    [companyId, limit],
  );
  return rows.map(toCompanyApplicant);
}

/** pg implementation of ApplicationRepository; `db` may be the pool or a transaction client. */
export function createApplicationRepository(db: Queryable): ApplicationRepository {
  return {
    findApplyTarget: (projectId) => findApplyTarget(db, projectId),
    lockExisting: (projectId, studentId) => lockExisting(db, projectId, studentId),
    create: (projectId, studentId, motivation) => insertApplication(db, projectId, studentId, motivation),
    reactivate: (applicationId, motivation) => reactivate(db, applicationId, motivation),
    markStarted: (applicationId, work) => markStarted(db, applicationId, work),
    declineAllApplied: (projectId, reason) => declineAllApplied(db, projectId, reason),
    findState: (applicationId, options) => findState(db, applicationId, options),
    setStatus: (applicationId, status) => setStatus(db, applicationId, status),
    setDecision: (applicationId, status, reason) => setDecision(db, applicationId, status, reason),
    markChangesRequested: (applicationId, minDueDate) => markChangesRequested(db, applicationId, minDueDate),
    hasOpenInvitation: (projectId, studentId, today) => hasOpenInvitation(db, projectId, studentId, today),
    lockStudent: (studentId) => lockStudent(db, studentId),
    countPending: (studentId) => countPending(db, studentId),
    saveSubmission: (applicationId, submission) => saveSubmission(db, applicationId, submission),
    saveReview: (applicationId, review) => saveReview(db, applicationId, review),
    findMine: (applicationId) => findMine(db, applicationId),
    listMine: (studentId, statuses, options = {}) => listMine(db, studentId, statuses, options),
    findApplicant: (applicationId) => findApplicant(db, applicationId),
    listProjectApplicants: (projectId) => listProjectApplicants(db, projectId),
    listRecentApplicants: (companyId, limit) => listRecentApplicants(db, companyId, limit),
  };
}
