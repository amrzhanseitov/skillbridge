import type { Queryable } from '../../db/pool.js';
import type {
  CompanyInvitation,
  InvitationQuota,
  InvitationStatus,
  UnavailableProject,
} from '../../types/api.js';
import { expiredSql, MAX_REOPENS, openSql, quotaLimits, statusSql } from './invitation-rules.js';
import {
  type CompanyInvitationRow,
  companyInvitationSelect,
  type StudentInvitationRow,
  studentInvitationSelect,
  toCompanyInvitation,
} from './invitation-rows.js';

/** Read models of invitations. `today` is always Node's `todayIsoDate()`, passed to SQL as a parameter. */

export interface CompanyInvitationFilter {
  readonly projectId?: string;
  readonly studentId?: string;
  readonly status?: InvitationStatus;
}

/** The company's invitations, newest first; `status` filters by the derived status. */
export async function listCompanyInvitations(
  db: Queryable,
  companyId: string,
  filter: CompanyInvitationFilter,
  today: string,
): Promise<CompanyInvitation[]> {
  const filters = [
    { expression: 'i.project_id', value: filter.projectId },
    { expression: 'i.student_id', value: filter.studentId },
    { expression: statusSql('$2'), value: filter.status },
  ].filter((entry): entry is { expression: string; value: string } => entry.value !== undefined);
  // $1 = company, $2 = today, then one placeholder per filter.
  const conditions = ['p.company_id = $1', ...filters.map((entry, index) => `${entry.expression} = $${index + 3}`)];
  const { rows } = await db.query<CompanyInvitationRow>(
    `${companyInvitationSelect('$2')} WHERE ${conditions.join(' AND ')} ORDER BY i.created_at DESC, i.id DESC`,
    [companyId, today, ...filters.map((entry) => entry.value)],
  );
  return rows.map(toCompanyInvitation);
}

export async function findCompanyInvitation(db: Queryable, invitationId: string, today: string): Promise<CompanyInvitation | null> {
  const { rows } = await db.query<CompanyInvitationRow>(`${companyInvitationSelect('$2')} WHERE i.id = $1`, [
    invitationId,
    today,
  ]);
  return rows[0] ? toCompanyInvitation(rows[0]) : null;
}

/** Pending (not expired) first by `created_at` desc, then the rest by `COALESCE(responded_at, created_at)` desc. */
export async function listStudentInvitationRows(
  db: Queryable,
  studentId: string,
  pendingOnly: boolean,
  today: string,
): Promise<StudentInvitationRow[]> {
  const open = openSql('$2');
  const { rows } = await db.query<StudentInvitationRow>(
    `${studentInvitationSelect('$2')}
     WHERE i.student_id = $1${pendingOnly ? ` AND ${open}` : ''}
     ORDER BY ${open} DESC,
              CASE WHEN ${open} THEN i.created_at ELSE COALESCE(i.responded_at, i.created_at) END DESC,
              i.id DESC`,
    [studentId, today],
  );
  return rows;
}

export async function findStudentInvitationRow(
  db: Queryable,
  invitationId: string,
  today: string,
): Promise<StudentInvitationRow | null> {
  const { rows } = await db.query<StudentInvitationRow>(`${studentInvitationSelect('$2')} WHERE i.id = $1`, [
    invitationId,
    today,
  ]);
  return rows[0] ?? null;
}

interface QuotaRow {
  readonly is_verified: boolean;
  readonly pending: number;
  readonly sent_last_24h: number;
}

const COMPANY_INVITATIONS = 'project_invitations i JOIN projects p ON p.id = i.project_id WHERE p.company_id = c.id';

/** Pending (not expired) invitations and the ones sent or reopened in the last 24 hours, with the limits. */
export async function loadQuota(db: Queryable, companyId: string, today: string): Promise<InvitationQuota> {
  const { rows } = await db.query<QuotaRow>(
    `SELECT c.is_verified,
            (SELECT count(*)::int FROM ${COMPANY_INVITATIONS} AND ${openSql('$2')}) AS pending,
            (SELECT count(*)::int FROM ${COMPANY_INVITATIONS} AND i.created_at > now() - interval '24 hours') AS sent_last_24h
     FROM companies c WHERE c.id = $1`,
    [companyId, today],
  );
  const row = rows[0];
  return {
    pending: row?.pending ?? 0,
    sentLast24h: row?.sent_last_24h ?? 0,
    ...quotaLimits(row?.is_verified ?? false),
  };
}

/** The company's projects the InviteModal must disable for this student; the first matching reason wins. */
export async function listUnavailableProjects(
  db: Queryable,
  companyId: string,
  studentId: string,
  today: string,
): Promise<UnavailableProject[]> {
  const { rows } = await db.query<UnavailableProject>(
    `SELECT "projectId", reason FROM (
       SELECT p.id AS "projectId", p.created_at,
              CASE
                WHEN EXISTS (SELECT 1 FROM applications a
                             WHERE a.project_id = p.id AND a.student_id = $2 AND a.status <> 'withdrawn')
                  THEN 'already_applied'
                WHEN i.status = 'accepted' OR ${openSql('$3')} THEN 'already_invited'
                WHEN i.status = 'declined' THEN 'declined'
                WHEN i.reopen_count >= ${MAX_REOPENS} AND (i.status = 'cancelled' OR ${expiredSql('$3')})
                  THEN 'reinvite_limit'
              END AS reason
       FROM projects p
       LEFT JOIN project_invitations i ON i.project_id = p.id AND i.student_id = $2
       WHERE p.company_id = $1
     ) t
     WHERE reason IS NOT NULL
     ORDER BY created_at DESC, "projectId"`,
    [companyId, studentId, today],
  );
  return rows;
}
