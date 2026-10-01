import type { Queryable } from '../../db/pool.js';
import type { InvitationDeclineReason, InvitationStatus, ProjectStatus } from '../../types/api.js';
import { statusSql } from './invitation-rules.js';

/**
 * Writes and row locks of the invitation workflow. Every method is meant to run inside one transaction (pass the
 * transaction client); the read models live in `invitation-queries.ts`.
 */

export interface InvitingCompany {
  readonly id: string;
  readonly name: string;
  readonly ownerId: string | null;
  readonly isVerified: boolean;
}

export interface InviteTarget {
  readonly id: string;
  readonly title: string;
  readonly status: ProjectStatus;
  readonly deadline: string;
}

/** The existing invitation of a (project, student) pair, with its derived status. */
export interface ExistingInvitation {
  readonly id: string;
  readonly status: InvitationStatus;
  readonly reopenCount: number;
}

/** A locked invitation about to be accepted, declined or cancelled. `status` is the derived one. */
export interface LockedInvitation {
  readonly id: string;
  readonly status: InvitationStatus;
  readonly studentId: string;
  readonly projectId: string;
  readonly projectTitle: string;
  readonly companyId: string;
  readonly companyName: string;
  readonly companyOwnerId: string | null;
}

export interface InvitationFields {
  readonly invitedBy: string;
  readonly message: string;
  /** YYYY-MM-DD: today + 14. */
  readonly expiresOn: string;
}

export interface NewInvitation extends InvitationFields {
  readonly projectId: string;
  readonly studentId: string;
}

export interface InvitationRepository {
  /**
   * Locks the company row for the rest of the transaction, so concurrent invites of one company are counted
   * against its quota one at a time. `FOR NO KEY UPDATE` does not block foreign-key checks on the row.
   */
  lockCompany(companyId: string): Promise<InvitingCompany | null>;
  /** The company's own project, share-locked so it cannot be closed while the invitation is written. */
  findOwnProject(projectId: string, companyId: string): Promise<InviteTarget | null>;
  hasActiveApplication(projectId: string, studentId: string): Promise<boolean>;
  lockPair(projectId: string, studentId: string, today: string): Promise<ExistingInvitation | null>;
  insert(invitation: NewInvitation): Promise<string>;
  /** Back to `pending` with the new message and expiry; response fields cleared, `reopen_count` + 1. */
  reopen(invitationId: string, fields: InvitationFields): Promise<void>;
  lockById(invitationId: string, today: string): Promise<LockedInvitation | null>;
  markAccepted(invitationId: string, applicationId: string): Promise<void>;
  markDeclined(invitationId: string, reason: InvitationDeclineReason | null): Promise<void>;
  markCancelled(invitationId: string): Promise<void>;
  /** Idempotent (`company_blocks`). */
  blockCompany(studentId: string, companyId: string): Promise<void>;
}

async function lockCompany(db: Queryable, companyId: string): Promise<InvitingCompany | null> {
  const { rows } = await db.query<InvitingCompany>(
    `SELECT id, name, owner_id AS "ownerId", is_verified AS "isVerified"
     FROM companies WHERE id = $1 FOR NO KEY UPDATE`,
    [companyId],
  );
  return rows[0] ?? null;
}

async function findOwnProject(db: Queryable, projectId: string, companyId: string): Promise<InviteTarget | null> {
  const { rows } = await db.query<InviteTarget>(
    `SELECT id, title, status, to_char(deadline, 'YYYY-MM-DD') AS deadline
     FROM projects WHERE id = $1 AND company_id = $2 FOR SHARE`,
    [projectId, companyId],
  );
  return rows[0] ?? null;
}

async function hasActiveApplication(db: Queryable, projectId: string, studentId: string): Promise<boolean> {
  const { rows } = await db.query<{ exists: boolean }>(
    `SELECT EXISTS (SELECT 1 FROM applications
                    WHERE project_id = $1 AND student_id = $2 AND status <> 'withdrawn') AS exists`,
    [projectId, studentId],
  );
  return rows[0]?.exists ?? false;
}

async function lockPair(db: Queryable, projectId: string, studentId: string, today: string): Promise<ExistingInvitation | null> {
  const { rows } = await db.query<ExistingInvitation>(
    `SELECT i.id, ${statusSql('$3')} AS status, i.reopen_count AS "reopenCount"
     FROM project_invitations i JOIN projects p ON p.id = i.project_id
     WHERE i.project_id = $1 AND i.student_id = $2
     FOR UPDATE OF i`,
    [projectId, studentId, today],
  );
  return rows[0] ?? null;
}

async function insert(db: Queryable, invitation: NewInvitation): Promise<string> {
  const { rows } = await db.query<{ id: string }>(
    `INSERT INTO project_invitations (project_id, student_id, invited_by, message, expires_on)
     VALUES ($1, $2, $3, $4, $5) RETURNING id`,
    [invitation.projectId, invitation.studentId, invitation.invitedBy, invitation.message, invitation.expiresOn],
  );
  const id = rows[0]?.id;
  if (!id) throw new Error('Invitation insert returned no id');
  return id;
}

async function reopen(db: Queryable, invitationId: string, fields: InvitationFields): Promise<void> {
  await db.query(
    `UPDATE project_invitations
     SET status = 'pending', invited_by = $2, message = $3, expires_on = $4, created_at = now(),
         responded_at = NULL, decline_reason = NULL, application_id = NULL, reopen_count = reopen_count + 1
     WHERE id = $1`,
    [invitationId, fields.invitedBy, fields.message, fields.expiresOn],
  );
}

async function lockById(db: Queryable, invitationId: string, today: string): Promise<LockedInvitation | null> {
  const { rows } = await db.query<LockedInvitation>(
    `SELECT i.id, ${statusSql('$2')} AS status, i.student_id AS "studentId",
            p.id AS "projectId", p.title AS "projectTitle",
            c.id AS "companyId", c.name AS "companyName", c.owner_id AS "companyOwnerId"
     FROM project_invitations i
     JOIN projects p ON p.id = i.project_id
     JOIN companies c ON c.id = p.company_id
     WHERE i.id = $1
     FOR UPDATE OF i`,
    [invitationId, today],
  );
  return rows[0] ?? null;
}

async function respond(db: Queryable, sql: string, params: readonly unknown[]): Promise<void> {
  await db.query(sql, [...params]);
}

/** pg implementation of InvitationRepository; `db` is normally a transaction client. */
export function createInvitationRepository(db: Queryable): InvitationRepository {
  return {
    lockCompany: (companyId) => lockCompany(db, companyId),
    findOwnProject: (projectId, companyId) => findOwnProject(db, projectId, companyId),
    hasActiveApplication: (projectId, studentId) => hasActiveApplication(db, projectId, studentId),
    lockPair: (projectId, studentId, today) => lockPair(db, projectId, studentId, today),
    insert: (invitation) => insert(db, invitation),
    reopen: (invitationId, fields) => reopen(db, invitationId, fields),
    lockById: (invitationId, today) => lockById(db, invitationId, today),
    markAccepted: (invitationId, applicationId) =>
      respond(
        db,
        `UPDATE project_invitations SET status = 'accepted', application_id = $2, responded_at = now() WHERE id = $1`,
        [invitationId, applicationId],
      ),
    markDeclined: (invitationId, reason) =>
      respond(
        db,
        `UPDATE project_invitations SET status = 'declined', decline_reason = $2, responded_at = now() WHERE id = $1`,
        [invitationId, reason],
      ),
    markCancelled: (invitationId) =>
      respond(db, `UPDATE project_invitations SET status = 'cancelled', responded_at = now() WHERE id = $1`, [invitationId]),
    blockCompany: (studentId, companyId) =>
      respond(db, 'INSERT INTO company_blocks (student_id, company_id) VALUES ($1, $2) ON CONFLICT DO NOTHING', [
        studentId,
        companyId,
      ]),
  };
}
