import type { ApplicationStatus, InvitationStatus, RelatedApplication, RelatedInvitation, StudentSummary, TalentRelation } from '../../types/api.js';
import type { Queryable } from '../../db/pool.js';

/**
 * SQL shared by Talent search and the shortlist: the student summary columns, a small immutable WHERE builder,
 * the derived invitation status and the relation lookups (the student's history with the calling company).
 * Aliases: u = users, sp = student_profiles.
 */

/** Never selects email or GPA. */
export const STUDENT_SUMMARY_COLUMNS = `
  u.id AS student_id, u.full_name AS student_full_name,
  COALESCE(sp.avatar_url, u.avatar_url) AS student_avatar_url,
  COALESCE(sp.headline, '') AS student_headline,
  COALESCE(sp.university, '') AS student_university,
  COALESCE(sp.skills, '{}') AS student_skills`;

export interface StudentSummaryRow {
  readonly student_id: string;
  readonly student_full_name: string;
  readonly student_avatar_url: string | null;
  readonly student_headline: string;
  readonly student_university: string;
  readonly student_skills: string[];
}

export function toStudentSummary(row: StudentSummaryRow): StudentSummary {
  return {
    id: row.student_id,
    fullName: row.student_full_name,
    avatarUrl: row.student_avatar_url,
    headline: row.student_headline,
    university: row.student_university,
    skills: row.student_skills,
  };
}

// ---------- WHERE builder ----------

export interface SqlWhere {
  readonly conditions: readonly string[];
  readonly params: readonly unknown[];
}

export function sqlWhere(params: readonly unknown[], conditions: readonly string[] = []): SqlWhere {
  return { conditions, params };
}

/** Adds `value` as the next numbered parameter and a condition built from its placeholder; returns a new builder. */
export function andParam(where: SqlWhere, value: unknown, condition: (placeholder: string) => string): SqlWhere {
  const params = [...where.params, value];
  return { conditions: [...where.conditions, condition(`$${params.length}`)], params };
}

/** Like `andParam` for several values at once: the condition receives one placeholder per value. */
export function andParams(where: SqlWhere, values: readonly unknown[], condition: (placeholders: readonly string[]) => string): SqlWhere {
  const params = [...where.params, ...values];
  const placeholders = values.map((_, index) => `$${where.params.length + index + 1}`);
  return { conditions: [...where.conditions, condition(placeholders)], params };
}

export function whereClause(where: SqlWhere): string {
  return where.conditions.length === 0 ? '' : `WHERE ${where.conditions.join('\n    AND ')}`;
}

// ---------- invitations ----------

/**
 * The derived invitation status (docs/api-contract.md, "Invitation expiry"): a pending invitation reads as expired
 * once its expiry or the project deadline has passed, or the project is closed. `today` is a placeholder bound to
 * Node's todayIsoDate().
 */
export function invitationStatusSql(invitation: string, project: string, today: string): string {
  return `CASE WHEN ${invitation}.status = 'pending' AND (${invitation}.expires_on < ${today}::date
      OR ${project}.deadline < ${today}::date OR ${project}.status <> 'open')
    THEN 'expired' ELSE ${invitation}.status END`;
}

// ---------- relations ----------

interface InvitationRelationRow {
  readonly student_id: string;
  readonly id: string;
  readonly project_id: string;
  readonly project_title: string;
  readonly status: InvitationStatus;
}

interface ApplicationRelationRow {
  readonly student_id: string;
  readonly id: string;
  readonly project_id: string;
  readonly project_title: string;
  readonly status: ApplicationStatus;
  readonly rating: number | null;
}

const LATEST_INVITATIONS_SQL = `
  SELECT DISTINCT ON (i.student_id) i.student_id, i.id, i.project_id, p.title AS project_title,
         ${invitationStatusSql('i', 'p', '$3')} AS status
  FROM project_invitations i
  JOIN projects p ON p.id = i.project_id
  WHERE p.company_id = $1 AND i.student_id = ANY($2::uuid[])
  ORDER BY i.student_id, i.created_at DESC, i.id DESC`;

const LATEST_APPLICATIONS_SQL = `
  SELECT DISTINCT ON (a.student_id) a.student_id, a.id, a.project_id, p.title AS project_title, a.status,
         CASE WHEN a.status = 'completed' THEN r.rating::float8 END AS rating
  FROM applications a
  JOIN projects p ON p.id = a.project_id
  LEFT JOIN reviews r ON r.application_id = a.id
  WHERE p.company_id = $1 AND a.student_id = ANY($2::uuid[]) AND a.status <> 'withdrawn'
  ORDER BY a.student_id, a.created_at DESC, a.id DESC`;

function toRelatedInvitation(row: InvitationRelationRow): RelatedInvitation {
  return { id: row.id, projectId: row.project_id, projectTitle: row.project_title, status: row.status };
}

function toRelatedApplication(row: ApplicationRelationRow): RelatedApplication {
  return { id: row.id, projectId: row.project_id, projectTitle: row.project_title, status: row.status, rating: row.rating };
}

export const NO_RELATION: TalentRelation = Object.freeze({ invitation: null, application: null });

/** The latest invitation from the company and the latest live application to it, per student (two queries). */
export async function loadRelations(
  db: Queryable,
  companyId: string,
  studentIds: readonly string[],
  today: string,
): Promise<ReadonlyMap<string, TalentRelation>> {
  const ids = [...new Set(studentIds)];
  if (ids.length === 0) return new Map();
  const invitations = await db.query<InvitationRelationRow>(LATEST_INVITATIONS_SQL, [companyId, ids, today]);
  const applications = await db.query<ApplicationRelationRow>(LATEST_APPLICATIONS_SQL, [companyId, ids]);
  const invitationBy = new Map(invitations.rows.map((row) => [row.student_id, toRelatedInvitation(row)]));
  const applicationBy = new Map(applications.rows.map((row) => [row.student_id, toRelatedApplication(row)]));
  return new Map(
    ids.map((id) => [id, { invitation: invitationBy.get(id) ?? null, application: applicationBy.get(id) ?? null }]),
  );
}
