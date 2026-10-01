import type {
  ApplicationSource,
  ApplicationStatus,
  ApplicationWorkflowFields,
  CompanyApplicant,
  MyApplication,
} from '../../types/api.js';
import {
  type CompanySummaryRow,
  type ProjectRow,
  type ReviewRow,
  type SubmissionRow,
  toIso,
  toProjectSummary,
  toReview,
  toSubmission,
} from '../shared/rows.js';
import { COMPANY_SUMMARY_COLUMNS, PROJECT_COLUMNS, REVIEW_COLUMNS, SUBMISSION_COLUMNS } from '../shared/sql.js';

/** Read models of an application: the student's view (MyApplication) and the company's (CompanyApplicant). */

interface ApplicationCoreRow {
  readonly id: string;
  readonly status: ApplicationStatus;
  readonly motivation: string;
  readonly created_at: Date;
  readonly updated_at: Date;
  readonly source: ApplicationSource;
  readonly accepted_at: Date | null;
  /** DATE formatted in SQL (see `APPLICATION_CORE_COLUMNS`). */
  readonly due_date: string | null;
  readonly revision_count: number;
  readonly decision_reason: string;
  /** From `LAST_CHANGE_REQUEST_JOIN`; null unless the work is back in progress after a change request. */
  readonly change_request_note: string | null;
  readonly change_request_at: Date | null;
}

/** `a` = applications. `due_date` is formatted in SQL so pg never turns the DATE into a timezone-shifted Date. */
const APPLICATION_CORE_COLUMNS = `
  a.id, a.status, a.motivation, a.created_at, a.updated_at,
  a.source, a.accepted_at, to_char(a.due_date, 'YYYY-MM-DD') AS due_date, a.revision_count, a.decision_reason,
  cr.note AS change_request_note, cr.created_at AS change_request_at`;

/** The latest change request, only while the work is back in progress because of one (`cr`). */
const LAST_CHANGE_REQUEST_JOIN = `
  LEFT JOIN LATERAL (
    SELECT e.note, e.created_at FROM application_events e
    WHERE e.application_id = a.id AND e.type = 'changes_requested'
      AND a.status = 'in_progress' AND a.revision_count > 0
    ORDER BY e.created_at DESC, e.id DESC
    LIMIT 1
  ) cr ON true`;

export type MyApplicationRow = ApplicationCoreRow & ProjectRow & CompanySummaryRow & SubmissionRow & ReviewRow;

export interface ApplicantRow extends ApplicationCoreRow, SubmissionRow, ReviewRow {
  readonly student_id: string;
  readonly student_full_name: string;
  readonly student_avatar_url: string | null;
  readonly student_headline: string;
  readonly student_university: string;
  readonly student_skills: string[];
  readonly project_id: string;
  readonly project_title: string;
  readonly project_skills: string[];
}

export const MY_APPLICATION_SELECT = `
  SELECT ${APPLICATION_CORE_COLUMNS},
         ${PROJECT_COLUMNS}, ${COMPANY_SUMMARY_COLUMNS}, ${SUBMISSION_COLUMNS}, ${REVIEW_COLUMNS}
  FROM applications a
  JOIN projects p ON p.id = a.project_id
  JOIN companies c ON c.id = p.company_id
  LEFT JOIN submissions s ON s.application_id = a.id
  LEFT JOIN reviews r ON r.application_id = a.id
  ${LAST_CHANGE_REQUEST_JOIN}`;

export const APPLICANT_SELECT = `
  SELECT ${APPLICATION_CORE_COLUMNS},
         u.id AS student_id, u.full_name AS student_full_name,
         COALESCE(sp.avatar_url, u.avatar_url) AS student_avatar_url,
         COALESCE(sp.headline, '') AS student_headline,
         COALESCE(sp.university, '') AS student_university,
         COALESCE(sp.skills, '{}') AS student_skills,
         p.id AS project_id, p.title AS project_title, p.skills AS project_skills,
         ${SUBMISSION_COLUMNS}, ${REVIEW_COLUMNS}
  FROM applications a
  JOIN users u ON u.id = a.student_id
  LEFT JOIN student_profiles sp ON sp.user_id = a.student_id
  JOIN projects p ON p.id = a.project_id
  LEFT JOIN submissions s ON s.application_id = a.id
  LEFT JOIN reviews r ON r.application_id = a.id
  ${LAST_CHANGE_REQUEST_JOIN}`;

type ApplicationCore = Pick<MyApplication, 'id' | 'status' | 'motivation' | 'createdAt' | 'updatedAt'> &
  ApplicationWorkflowFields;

function toApplicationCore(row: ApplicationCoreRow): ApplicationCore {
  return {
    id: row.id,
    status: row.status,
    motivation: row.motivation,
    createdAt: toIso(row.created_at),
    updatedAt: toIso(row.updated_at),
    source: row.source,
    acceptedAt: row.accepted_at ? toIso(row.accepted_at) : null,
    dueDate: row.due_date,
    revisionCount: row.revision_count,
    decisionReason: row.decision_reason,
    lastChangeRequest:
      row.change_request_note !== null && row.change_request_at !== null
        ? { note: row.change_request_note, requestedAt: toIso(row.change_request_at) }
        : null,
  };
}

export function toMyApplication(row: MyApplicationRow): MyApplication {
  return {
    ...toApplicationCore(row),
    project: toProjectSummary(row),
    submission: toSubmission(row),
    review: toReview(row),
  };
}

export function toCompanyApplicant(row: ApplicantRow): CompanyApplicant {
  return {
    ...toApplicationCore(row),
    student: {
      id: row.student_id,
      fullName: row.student_full_name,
      avatarUrl: row.student_avatar_url,
      headline: row.student_headline,
      university: row.student_university,
      skills: row.student_skills,
    },
    project: { id: row.project_id, title: row.project_title, skills: row.project_skills },
    submission: toSubmission(row),
    review: toReview(row),
  };
}
