import type { Queryable } from '../../db/pool.js';
import type { CompanySummary, ProfileVisibility } from '../../types/api.js';
import { type CompanySummaryRow, toCompanySummary, toIso } from '../shared/rows.js';
import { COMPANY_SUMMARY_COLUMNS } from '../shared/sql.js';
import { DEFAULT_VISIBILITY, type VisibilitySettings } from './visibility-rules.js';

/** Storage of a student's privacy settings (student_profiles) and company blocks (company_blocks). */
export interface VisibilityRepository {
  /**
   * null when the id is unknown or not a student; defaults when the student has no profile row yet. `lock` takes a
   * row lock on the profile row (inside a transaction, after `ensureProfileRow`).
   */
  findSettings(studentId: string, options?: { readonly lock: boolean }): Promise<VisibilitySettings | null>;
  /** Creates the student's empty profile row when it is missing. */
  ensureProfileRow(studentId: string): Promise<void>;
  /** Writes the settings; the first opt-in records `discoverable_at` (never cleared). */
  saveSettings(studentId: string, settings: VisibilitySettings): Promise<void>;
  /** Most recent block first. */
  listBlockedCompanies(studentId: string): Promise<CompanySummary[]>;
  /** Idempotent; false when the company does not exist (nothing is written). */
  block(studentId: string, companyId: string): Promise<boolean>;
  /** Idempotent. */
  unblock(studentId: string, companyId: string): Promise<void>;
}

interface SettingsRow {
  readonly has_profile: boolean;
  readonly is_discoverable: boolean | null;
  readonly discoverable_at: Date | null;
  readonly profile_visibility: ProfileVisibility | null;
  readonly show_gpa: boolean | null;
  readonly weekly_hours: number | null;
  /** DATE formatted in SQL. */
  readonly available_from: string | null;
}

function toSettings(row: SettingsRow): VisibilitySettings {
  if (!row.has_profile) return DEFAULT_VISIBILITY;
  return {
    discoverable: row.is_discoverable ?? false,
    discoverableSince: row.discoverable_at ? toIso(row.discoverable_at) : null,
    profileVisibility: row.profile_visibility ?? 'public',
    showGpa: row.show_gpa ?? true,
    availability: { weeklyHours: row.weekly_hours, availableFrom: row.available_from },
  };
}

async function findSettings(db: Queryable, studentId: string, lock: boolean): Promise<VisibilitySettings | null> {
  // Lock first, read second (a locking read cannot target the nullable side of the outer join below).
  if (lock) await db.query('SELECT 1 FROM student_profiles WHERE user_id = $1 FOR UPDATE', [studentId]);
  const { rows } = await db.query<SettingsRow>(
    `SELECT sp.user_id IS NOT NULL AS has_profile, sp.is_discoverable, sp.discoverable_at, sp.profile_visibility,
            sp.show_gpa, sp.weekly_hours, to_char(sp.available_from, 'YYYY-MM-DD') AS available_from
     FROM users u LEFT JOIN student_profiles sp ON sp.user_id = u.id
     WHERE u.id = $1 AND u.role = 'student'`,
    [studentId],
  );
  return rows[0] ? toSettings(rows[0]) : null;
}

async function saveSettings(db: Queryable, studentId: string, settings: VisibilitySettings): Promise<void> {
  await db.query(
    `UPDATE student_profiles SET
       is_discoverable = $2,
       discoverable_at = CASE WHEN $2 THEN COALESCE(discoverable_at, now()) ELSE discoverable_at END,
       profile_visibility = $3, show_gpa = $4, weekly_hours = $5, available_from = $6, updated_at = now()
     WHERE user_id = $1`,
    [
      studentId,
      settings.discoverable,
      settings.profileVisibility,
      settings.showGpa,
      settings.availability.weeklyHours,
      settings.availability.availableFrom,
    ],
  );
}

async function listBlockedCompanies(db: Queryable, studentId: string): Promise<CompanySummary[]> {
  const { rows } = await db.query<CompanySummaryRow>(
    `SELECT ${COMPANY_SUMMARY_COLUMNS}
     FROM company_blocks b JOIN companies c ON c.id = b.company_id
     WHERE b.student_id = $1
     ORDER BY b.created_at DESC, c.name ASC`,
    [studentId],
  );
  return rows.map(toCompanySummary);
}

/** One statement, so a company deleted meanwhile can never fail the insert on its foreign key. */
async function block(db: Queryable, studentId: string, companyId: string): Promise<boolean> {
  const { rows } = await db.query<{ found: boolean }>(
    `WITH company AS (SELECT id FROM companies WHERE id = $2),
          inserted AS (
            INSERT INTO company_blocks (student_id, company_id) SELECT $1, id FROM company
            ON CONFLICT (student_id, company_id) DO NOTHING
          )
     SELECT EXISTS (SELECT 1 FROM company) AS found`,
    [studentId, companyId],
  );
  return rows[0]?.found ?? false;
}

/** pg implementation of VisibilityRepository. */
export function createVisibilityRepository(db: Queryable): VisibilityRepository {
  return {
    findSettings: (studentId, options) => findSettings(db, studentId, options?.lock ?? false),
    ensureProfileRow: async (studentId) => {
      await db.query('INSERT INTO student_profiles (user_id) VALUES ($1) ON CONFLICT (user_id) DO NOTHING', [studentId]);
    },
    saveSettings: (studentId, settings) => saveSettings(db, studentId, settings),
    listBlockedCompanies: (studentId) => listBlockedCompanies(db, studentId),
    block: (studentId, companyId) => block(db, studentId, companyId),
    unblock: async (studentId, companyId) => {
      await db.query('DELETE FROM company_blocks WHERE student_id = $1 AND company_id = $2', [studentId, companyId]);
    },
  };
}
