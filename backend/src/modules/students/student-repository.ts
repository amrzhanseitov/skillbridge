import type { Queryable } from '../../db/pool.js';
import type { CompletedProjectEvidence, Review, StudentProfile } from '../../types/api.js';
import {
  type CompanySummaryRow,
  type ReviewRow,
  type SubmissionRow,
  toCompanySummary,
  toReview,
  toSubmission,
} from '../shared/rows.js';
import { COMPANY_SUMMARY_COLUMNS, REVIEW_COLUMNS, SUBMISSION_COLUMNS } from '../shared/sql.js';

export interface StudentRepository {
  /**
   * null when the id is unknown or belongs to a company account. `lock` first takes a row lock on the user
   * (inside a transaction) so concurrent read-modify-write profile updates cannot lose each other's changes.
   */
  findProfile(studentId: string, options?: { readonly lock: boolean }): Promise<StudentProfile | null>;
  /** Writes every editable field (name on users, the rest on student_profiles). */
  saveProfile(profile: StudentProfile): Promise<void>;
  /** Completed applications with their reviews, newest completion first. */
  listCompletedEvidence(studentId: string): Promise<CompletedProjectEvidence[]>;
}

interface ProfileRow {
  readonly id: string;
  readonly full_name: string;
  readonly avatar_url: string | null;
  readonly headline: string;
  readonly location: string;
  readonly about: string;
  readonly university: string;
  readonly degree: string;
  readonly study_start_year: number | null;
  readonly study_end_year: number | null;
  /** NUMERIC comes back from pg as a string. */
  readonly gpa: string | null;
  readonly skills: string[];
  readonly portfolio_url: string;
  readonly github_url: string;
  readonly is_discoverable: boolean;
  readonly weekly_hours: number | null;
  /** DATE formatted in SQL. */
  readonly available_from: string | null;
}

type EvidenceRow = CompanySummaryRow &
  SubmissionRow &
  ReviewRow & {
    readonly application_id: string;
    readonly project_id: string;
    readonly project_title: string;
    readonly project_skills: string[];
    readonly project_duration_weeks: number;
  };

function toProfile(row: ProfileRow): StudentProfile {
  return {
    id: row.id,
    fullName: row.full_name,
    avatarUrl: row.avatar_url,
    headline: row.headline,
    location: row.location,
    about: row.about,
    university: row.university,
    degree: row.degree,
    studyStartYear: row.study_start_year,
    studyEndYear: row.study_end_year,
    gpa: row.gpa === null ? null : Number(row.gpa),
    skills: row.skills,
    portfolioUrl: row.portfolio_url,
    githubUrl: row.github_url,
    discoverable: row.is_discoverable,
    // Stored values: `presentProfile` masks them ({null, null}) for non-owners unless the student is discoverable.
    availability: { weeklyHours: row.weekly_hours, availableFrom: row.available_from },
  };
}

function toEvidence(row: EvidenceRow): CompletedProjectEvidence {
  const review: Review | null = toReview(row);
  if (!review) throw new Error('Completed application without a review');
  return {
    applicationId: row.application_id,
    project: {
      id: row.project_id,
      title: row.project_title,
      skills: row.project_skills,
      durationWeeks: row.project_duration_weeks,
    },
    company: toCompanySummary(row),
    submission: toSubmission(row),
    review,
    completedAt: review.createdAt,
  };
}

async function findProfile(db: Queryable, studentId: string, lock: boolean): Promise<StudentProfile | null> {
  // Lock first, read second: under READ COMMITTED a single `SELECT ... FOR UPDATE` re-checks only the
  // locked row, so the joined profile could still be the pre-lock version. A new statement sees it all.
  if (lock) await db.query('SELECT 1 FROM users WHERE id = $1 FOR UPDATE', [studentId]);
  const { rows } = await db.query<ProfileRow>(
    `SELECT u.id, u.full_name, COALESCE(sp.avatar_url, u.avatar_url) AS avatar_url,
            COALESCE(sp.headline, '') AS headline, COALESCE(sp.location, '') AS location,
            COALESCE(sp.about, '') AS about, COALESCE(sp.university, '') AS university,
            COALESCE(sp.degree, '') AS degree, sp.study_start_year, sp.study_end_year, sp.gpa,
            COALESCE(sp.skills, '{}') AS skills, COALESCE(sp.portfolio_url, '') AS portfolio_url,
            COALESCE(sp.github_url, '') AS github_url, COALESCE(sp.is_discoverable, false) AS is_discoverable,
            sp.weekly_hours, to_char(sp.available_from, 'YYYY-MM-DD') AS available_from
     FROM users u LEFT JOIN student_profiles sp ON sp.user_id = u.id
     WHERE u.id = $1 AND u.role = 'student'`,
    [studentId],
  );
  return rows[0] ? toProfile(rows[0]) : null;
}

async function saveProfile(db: Queryable, profile: StudentProfile): Promise<void> {
  await db.query('UPDATE users SET full_name = $2, updated_at = now() WHERE id = $1', [profile.id, profile.fullName]);
  await db.query(
    `INSERT INTO student_profiles (user_id, headline, location, about, university, degree, study_start_year,
                                   study_end_year, gpa, skills, portfolio_url, github_url, updated_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, now())
     ON CONFLICT (user_id) DO UPDATE SET
       headline = EXCLUDED.headline, location = EXCLUDED.location, about = EXCLUDED.about,
       university = EXCLUDED.university, degree = EXCLUDED.degree,
       study_start_year = EXCLUDED.study_start_year, study_end_year = EXCLUDED.study_end_year,
       gpa = EXCLUDED.gpa, skills = EXCLUDED.skills, portfolio_url = EXCLUDED.portfolio_url,
       github_url = EXCLUDED.github_url, updated_at = now()`,
    [
      profile.id,
      profile.headline,
      profile.location,
      profile.about,
      profile.university,
      profile.degree,
      profile.studyStartYear,
      profile.studyEndYear,
      profile.gpa,
      [...profile.skills],
      profile.portfolioUrl,
      profile.githubUrl,
    ],
  );
}

async function listCompletedEvidence(db: Queryable, studentId: string): Promise<CompletedProjectEvidence[]> {
  const { rows } = await db.query<EvidenceRow>(
    `SELECT a.id AS application_id, p.id AS project_id, p.title AS project_title, p.skills AS project_skills,
            p.duration_weeks AS project_duration_weeks,
            ${COMPANY_SUMMARY_COLUMNS}, ${SUBMISSION_COLUMNS}, ${REVIEW_COLUMNS}
     FROM applications a
     JOIN projects p ON p.id = a.project_id
     JOIN companies c ON c.id = p.company_id
     JOIN reviews r ON r.application_id = a.id
     LEFT JOIN submissions s ON s.application_id = a.id
     WHERE a.student_id = $1 AND a.status = 'completed'
     ORDER BY r.created_at DESC, a.id DESC`,
    [studentId],
  );
  return rows.map(toEvidence);
}

/** pg implementation of StudentRepository. */
export function createStudentRepository(db: Queryable): StudentRepository {
  return {
    findProfile: (studentId, options) => findProfile(db, studentId, options?.lock ?? false),
    saveProfile: (profile) => saveProfile(db, profile),
    listCompletedEvidence: (studentId) => listCompletedEvidence(db, studentId),
  };
}
