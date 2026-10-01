import type { AppConfig } from '../../config.js';
import type { Queryable } from '../../db/pool.js';
import type { ProfileVisibility } from '../../types/api.js';

/**
 * The one reach rule between companies and students (docs/api-contract.md, "Reach rule"):
 *
 *   companyCanReach = NOT blocked AND (discoverable-and-public OR RELATED_TO)
 *   RELATED_TO      = the student has a non-withdrawn application to one of the company's projects
 *                     (pending invitations never grant access)
 *
 * Used by invite, shortlist and private-profile access. Talent search uses only the discoverable branch
 * (`discoverableBy`), so nobody is findable without opting in. SQL fragments expect the aliases
 * `u` = users and `sp` = student_profiles (LEFT JOIN is fine) and take a numbered placeholder such as '$2'.
 */

export type SqlPlaceholder = string;

/** Who is looking at a student profile. `related`/`blocked` describe the company's relation to the student. */
export type ProfileViewer =
  | { readonly kind: 'anonymous' }
  | { readonly kind: 'owner' }
  | { readonly kind: 'student' }
  | { readonly kind: 'company'; readonly related: boolean; readonly blocked: boolean };

export interface CompanyRelation {
  readonly related: boolean;
  readonly blocked: boolean;
}

export interface StudentReachSettings {
  readonly discoverable: boolean;
  readonly profileVisibility: ProfileVisibility;
}

const PLACEHOLDER = /^\$[1-9]\d{0,2}$/;

function placeholder(param: SqlPlaceholder): string {
  if (!PLACEHOLDER.test(param)) throw new Error(`Expected a numbered SQL placeholder such as $1, got ${JSON.stringify(param)}`);
  return param;
}

// ---------- pure rules ----------

/** Public profiles are visible to anyone; private ones to the owner and to related companies that are not blocked. */
export function canViewProfile(visibility: ProfileVisibility, viewer: ProfileViewer): boolean {
  if (visibility === 'public' || viewer.kind === 'owner') return true;
  return viewer.kind === 'company' && viewer.related && !viewer.blocked;
}

/** `show_gpa = false` hides GPA from everyone except the owner (related companies included). */
export function canSeeGpa(showGpa: boolean, viewer: ProfileViewer): boolean {
  return showGpa || viewer.kind === 'owner';
}

/** The reach rule for one known pair, e.g. after `loadCompanyRelation`. */
export function companyCanReachStudent(relation: CompanyRelation, student: StudentReachSettings): boolean {
  if (relation.blocked) return false;
  return (student.discoverable && student.profileVisibility === 'public') || relation.related;
}

/** In production, demo students (users.is_demo) are left out of Talent search for companies that are not demo ones. */
export function hidesDemoStudents(env: AppConfig['env'], companyIsDemo: boolean): boolean {
  return env === 'production' && !companyIsDemo;
}

// ---------- SQL fragments ----------

export function notBlockedBy(companyParam: SqlPlaceholder): string {
  const company = placeholder(companyParam);
  return `NOT EXISTS (SELECT 1 FROM company_blocks cb WHERE cb.student_id = u.id AND cb.company_id = ${company})`;
}

export function relatedTo(companyParam: SqlPlaceholder): string {
  const company = placeholder(companyParam);
  return `EXISTS (SELECT 1 FROM applications ra JOIN projects rp ON rp.id = ra.project_id
    WHERE ra.student_id = u.id AND rp.company_id = ${company} AND ra.status <> 'withdrawn')`;
}

const DISCOVERABLE_PUBLIC = `(COALESCE(sp.is_discoverable, false) AND COALESCE(sp.profile_visibility, 'public') <> 'private')`;

/** Talent search candidates: opted in, not private, not blocked by the company. */
export function discoverableBy(companyParam: SqlPlaceholder): string {
  return `(${DISCOVERABLE_PUBLIC} AND ${notBlockedBy(companyParam)})`;
}

/** The full reach rule: NOT blocked AND (discoverable-and-public OR RELATED_TO). */
export function companyCanReach(companyParam: SqlPlaceholder): string {
  return `(${notBlockedBy(companyParam)} AND (${DISCOVERABLE_PUBLIC} OR ${relatedTo(companyParam)}))`;
}

/** 'TRUE' outside production; in production keeps demo students only for companies owned by a demo user. */
export function demoStudentsVisibleTo(env: AppConfig['env'], companyParam: SqlPlaceholder): string {
  const company = placeholder(companyParam);
  if (env !== 'production') return 'TRUE';
  return `(NOT u.is_demo OR EXISTS (SELECT 1 FROM companies dc JOIN users du ON du.id = dc.owner_id
    WHERE dc.id = ${company} AND du.is_demo))`;
}

// ---------- lookups ----------

/** Whether the company is related to the student and whether the student blocked it. */
export async function loadCompanyRelation(db: Queryable, studentId: string, companyId: string): Promise<CompanyRelation> {
  const { rows } = await db.query<{ related: boolean; blocked: boolean }>(
    `SELECT ${relatedTo('$2')} AS related, NOT ${notBlockedBy('$2')} AS blocked
     FROM users u WHERE u.id = $1`,
    [studentId, companyId],
  );
  return { related: rows[0]?.related ?? false, blocked: rows[0]?.blocked ?? false };
}

export async function isRelatedToCompany(db: Queryable, studentId: string, companyId: string): Promise<boolean> {
  return (await loadCompanyRelation(db, studentId, companyId)).related;
}

/** The reach rule for one student id; false for unknown ids and non-students (callers answer 404). */
export async function canCompanyReach(db: Queryable, studentId: string, companyId: string): Promise<boolean> {
  const { rows } = await db.query<{ reachable: boolean }>(
    `SELECT ${companyCanReach('$2')} AS reachable
     FROM users u LEFT JOIN student_profiles sp ON sp.user_id = u.id
     WHERE u.id = $1 AND u.role = 'student'`,
    [studentId, companyId],
  );
  return rows[0]?.reachable ?? false;
}
