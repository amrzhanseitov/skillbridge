import type { Queryable } from '../../db/pool.js';
import type { PendingInvitation, ProjectSummary } from '../../types/api.js';
import { type CompanySummaryRow, type ProjectRow, toIso, toProjectSummary } from '../shared/rows.js';
import { COMPANY_SUMMARY_COLUMNS, PROJECT_COLUMNS } from '../shared/sql.js';

/**
 * Student-specific reads of the marketplace: the open invitation on the project page and the candidates for
 * "Recommended for you". `today` is always Node's todayIsoDate(), passed in as a parameter.
 */
export interface ProjectViewerRepository {
  /**
   * The student's pending invitation to the project that has not expired (derived: its expiry, the deadline and
   * the project status), or null. `expiresOn` is the earlier of the stored expiry and the deadline.
   */
  findOpenInvitation(projectId: string, studentId: string, today: string): Promise<PendingInvitation | null>;
  /**
   * Open listings whose deadline has not passed, that list skills and that the student has no non-withdrawn
   * application to; newest first, at most `max`.
   */
  listRecommendationCandidates(studentId: string, today: string, max: number): Promise<ProjectSummary[]>;
}

interface InvitationRow {
  readonly id: string;
  readonly message: string;
  readonly created_at: Date;
  readonly expires_on: string;
  readonly sender_full_name: string | null;
  readonly sender_avatar_url: string | null;
}

function toPendingInvitation(row: InvitationRow): PendingInvitation {
  return {
    id: row.id,
    message: row.message,
    createdAt: toIso(row.created_at),
    expiresOn: row.expires_on,
    invitedBy: row.sender_full_name === null ? null : { fullName: row.sender_full_name, avatarUrl: row.sender_avatar_url },
  };
}

async function findOpenInvitation(
  db: Queryable,
  projectId: string,
  studentId: string,
  today: string,
): Promise<PendingInvitation | null> {
  const { rows } = await db.query<InvitationRow>(
    `SELECT i.id, i.message, i.created_at, to_char(LEAST(i.expires_on, p.deadline), 'YYYY-MM-DD') AS expires_on,
            u.full_name AS sender_full_name, u.avatar_url AS sender_avatar_url
     FROM project_invitations i
     JOIN projects p ON p.id = i.project_id
     LEFT JOIN users u ON u.id = i.invited_by
     WHERE i.project_id = $1 AND i.student_id = $2 AND i.status = 'pending'
       AND i.expires_on >= $3::date AND p.deadline >= $3::date AND p.status = 'open'`,
    [projectId, studentId, today],
  );
  return rows[0] ? toPendingInvitation(rows[0]) : null;
}

async function listRecommendationCandidates(
  db: Queryable,
  studentId: string,
  today: string,
  max: number,
): Promise<ProjectSummary[]> {
  const { rows } = await db.query<ProjectRow & CompanySummaryRow>(
    `SELECT ${PROJECT_COLUMNS}, ${COMPANY_SUMMARY_COLUMNS}
     FROM projects p JOIN companies c ON c.id = p.company_id
     WHERE p.status = 'open' AND p.deadline >= $2::date AND cardinality(p.skills) > 0
       AND NOT EXISTS (SELECT 1 FROM applications a
                       WHERE a.project_id = p.id AND a.student_id = $1 AND a.status <> 'withdrawn')
     ORDER BY p.created_at DESC, p.id DESC
     LIMIT $3`,
    [studentId, today, max],
  );
  return rows.map(toProjectSummary);
}

/** pg implementation of ProjectViewerRepository. */
export function createProjectViewerRepository(db: Queryable): ProjectViewerRepository {
  return {
    findOpenInvitation: (projectId, studentId, today) => findOpenInvitation(db, projectId, studentId, today),
    listRecommendationCandidates: (studentId, today, max) => listRecommendationCandidates(db, studentId, today, max),
  };
}
