import type {
  CompanyInvitation,
  InvitationDeclineReason,
  InvitationSender,
  InvitationStatus,
  StudentInvitation,
} from '../../types/api.js';
import { type CompanySummaryRow, type ProjectRow, toIso, toProjectSummary } from '../shared/rows.js';
import { COMPANY_SUMMARY_COLUMNS, PROJECT_COLUMNS } from '../shared/sql.js';
import { EXPIRES_ON_SQL, statusSql } from './invitation-rules.js';

/**
 * Read models of an invitation: the student's view (StudentInvitation) and the inviting
 * company's (CompanyInvitation). Aliases: i = project_invitations, p = projects, c = companies, ib = the sender,
 * u / sp = the invited student. Every select takes the numbered placeholder of today's date.
 */

interface InvitationCoreRow {
  readonly id: string;
  readonly status: InvitationStatus;
  readonly message: string;
  readonly created_at: Date;
  readonly responded_at: Date | null;
  readonly expires_on: string;
  readonly application_id: string | null;
}

export interface StudentInvitationRow extends InvitationCoreRow, ProjectRow, CompanySummaryRow {
  readonly project_deliverables: string[];
  readonly invited_by_name: string | null;
  readonly invited_by_avatar_url: string | null;
}

export interface CompanyInvitationRow extends InvitationCoreRow {
  readonly decline_reason: InvitationDeclineReason | null;
  readonly student_id: string;
  readonly student_full_name: string;
  readonly student_avatar_url: string | null;
  readonly student_headline: string;
  readonly student_university: string;
  readonly student_skills: string[];
  readonly project_id: string;
  readonly project_title: string;
}

function coreColumns(todayParam: string): string {
  return `i.id, ${statusSql(todayParam)} AS status, i.message, i.created_at, i.responded_at,
          ${EXPIRES_ON_SQL} AS expires_on, i.application_id`;
}

export function studentInvitationSelect(todayParam: string): string {
  return `
    SELECT ${coreColumns(todayParam)},
           ${PROJECT_COLUMNS}, p.deliverables AS project_deliverables, ${COMPANY_SUMMARY_COLUMNS},
           ib.full_name AS invited_by_name, ib.avatar_url AS invited_by_avatar_url
    FROM project_invitations i
    JOIN projects p ON p.id = i.project_id
    JOIN companies c ON c.id = p.company_id
    LEFT JOIN users ib ON ib.id = i.invited_by`;
}

export function companyInvitationSelect(todayParam: string): string {
  return `
    SELECT ${coreColumns(todayParam)}, i.decline_reason,
           u.id AS student_id, u.full_name AS student_full_name,
           COALESCE(sp.avatar_url, u.avatar_url) AS student_avatar_url,
           COALESCE(sp.headline, '') AS student_headline,
           COALESCE(sp.university, '') AS student_university,
           COALESCE(sp.skills, '{}') AS student_skills,
           p.id AS project_id, p.title AS project_title
    FROM project_invitations i
    JOIN projects p ON p.id = i.project_id
    JOIN users u ON u.id = i.student_id
    LEFT JOIN student_profiles sp ON sp.user_id = u.id`;
}

function sender(row: Pick<StudentInvitationRow, 'invited_by_name' | 'invited_by_avatar_url'>): InvitationSender | null {
  if (row.invited_by_name === null) return null;
  return { fullName: row.invited_by_name, avatarUrl: row.invited_by_avatar_url };
}

/** StudentInvitation without `match`, which the service scores from the student's evidence. */
export function toStudentInvitation(row: StudentInvitationRow): Omit<StudentInvitation, 'match'> {
  return {
    id: row.id,
    status: row.status,
    message: row.message,
    createdAt: toIso(row.created_at),
    respondedAt: row.responded_at ? toIso(row.responded_at) : null,
    expiresOn: row.expires_on,
    invitedBy: sender(row),
    project: { ...toProjectSummary(row), deliverables: row.project_deliverables },
    applicationId: row.application_id,
  };
}

export function toCompanyInvitation(row: CompanyInvitationRow): CompanyInvitation {
  return {
    id: row.id,
    status: row.status,
    message: row.message,
    createdAt: toIso(row.created_at),
    respondedAt: row.responded_at ? toIso(row.responded_at) : null,
    expiresOn: row.expires_on,
    declineReason: row.decline_reason,
    student: {
      id: row.student_id,
      fullName: row.student_full_name,
      avatarUrl: row.student_avatar_url,
      headline: row.student_headline,
      university: row.student_university,
      skills: row.student_skills,
    },
    project: { id: row.project_id, title: row.project_title },
    applicationId: row.application_id,
  };
}
