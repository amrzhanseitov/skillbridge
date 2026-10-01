import type { Queryable } from '../../db/pool.js';
import type { ApplicationStatus, CompanyApplicant, RankedApplicant } from '../../types/api.js';
import { APPLICANT_SELECT, type ApplicantRow, toCompanyApplicant } from '../applications/application-rows.js';
import { buildSignals, emptySignals, loadTalentProfiles } from '../shared/talent-profiles.js';

/**
 * Company-side applicant reads (v0.0.2): the project page list with its "Left" group, the console review queue, and
 * the server-computed signals every applicant card shows.
 */

/** Console order: work to review first, then new applications; people who left the work come last ("Left"). */
export const PROJECT_APPLICANT_ORDER: readonly ApplicationStatus[] = [
  'submitted',
  'applied',
  'in_progress',
  'completed',
  'declined',
  'withdrawn',
];

/**
 * A project's applicants in console order, newest first within a status. Withdrawn applications are hidden, except
 * those withdrawn after the work had started (`accepted_at` is kept when a student leaves): the "Left" group.
 */
export async function listProjectApplicants(db: Queryable, projectId: string): Promise<CompanyApplicant[]> {
  const { rows } = await db.query<ApplicantRow>(
    `${APPLICANT_SELECT}
     WHERE a.project_id = $1 AND (a.status <> 'withdrawn' OR a.accepted_at IS NOT NULL)
     ORDER BY array_position($2::text[], a.status), a.created_at DESC, a.id DESC`,
    [projectId, [...PROJECT_APPLICANT_ORDER]],
  );
  return rows.map(toCompanyApplicant);
}

/** Submitted work across the company's projects, oldest submission first (the "Needs review" queue). */
export async function listReviewQueue(db: Queryable, companyId: string, limit: number): Promise<CompanyApplicant[]> {
  const { rows } = await db.query<ApplicantRow>(
    `${APPLICANT_SELECT}
     WHERE p.company_id = $1 AND a.status = 'submitted'
     ORDER BY s.submitted_at ASC NULLS LAST, a.id ASC
     LIMIT $2`,
    [companyId, limit],
  );
  return rows.map(toCompanyApplicant);
}

/**
 * Adds signals to applicants with one bulk evidence load, each scored against the skills of its own project.
 * The match is computed for every status; the UI shows the pill only for `applied` applicants.
 */
export async function rankApplicants(
  db: Queryable,
  applicants: readonly CompanyApplicant[],
): Promise<RankedApplicant[]> {
  const profiles = await loadTalentProfiles(
    db,
    applicants.map((applicant) => applicant.student.id),
  );
  return applicants.map((applicant) => {
    const profile = profiles.get(applicant.student.id);
    return { ...applicant, signals: profile ? buildSignals(profile, applicant.project.skills) : emptySignals() };
  });
}
