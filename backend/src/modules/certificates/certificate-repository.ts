import type { Queryable } from '../../db/pool.js';
import { truncateText } from '../../lib/text.js';
import type { Certificate, ProfileVisibility } from '../../types/api.js';
import { type CompanySummaryRow, toCompanySummary, toIso } from '../shared/rows.js';
import { COMPANY_SUMMARY_COLUMNS } from '../shared/sql.js';

/** A certificate quotes at most this many characters of the review feedback (whitespace collapsed, "…" when cut). */
export const CERTIFICATE_FEEDBACK_MAX = 280;

interface CertificateRow extends CompanySummaryRow {
  readonly certificate_code: string;
  /** NUMERIC comes back from pg as a string. */
  readonly rating: string;
  readonly feedback: string;
  readonly verified_skills: string[];
  readonly issued_at: Date;
  readonly student_id: string;
  readonly student_full_name: string;
  readonly student_visibility: ProfileVisibility;
  readonly project_id: string;
  readonly project_title: string;
  readonly project_duration_weeks: number;
}

/**
 * One review joined to its application, student, project and company. Only completed applications carry a
 * certificate; a student without a profile row has the default public visibility.
 */
const CERTIFICATE_SQL = `
  SELECT r.certificate_code, r.rating, r.feedback, r.verified_skills, r.created_at AS issued_at,
         u.id AS student_id, u.full_name AS student_full_name,
         COALESCE(sp.profile_visibility, 'public') AS student_visibility,
         p.id AS project_id, p.title AS project_title, p.duration_weeks AS project_duration_weeks,
         ${COMPANY_SUMMARY_COLUMNS}
  FROM reviews r
  JOIN applications a ON a.id = r.application_id
  JOIN users u ON u.id = a.student_id
  LEFT JOIN student_profiles sp ON sp.user_id = u.id
  JOIN projects p ON p.id = a.project_id
  JOIN companies c ON c.id = p.company_id
  WHERE r.certificate_code = $1 AND a.status = 'completed'`;

function toCertificate(row: CertificateRow): Certificate {
  return {
    code: row.certificate_code,
    // The id (and so the passport link) only while the profile is public; the name always, the student shares it.
    student: { id: row.student_visibility === 'public' ? row.student_id : null, fullName: row.student_full_name },
    project: { id: row.project_id, title: row.project_title, durationWeeks: row.project_duration_weeks },
    company: toCompanySummary(row),
    rating: Number(row.rating),
    feedback: truncateText(row.feedback, CERTIFICATE_FEEDBACK_MAX),
    verifiedSkills: row.verified_skills,
    issuedAt: toIso(row.issued_at),
  };
}

/** The public certificate for an upper-case code, or null when no completed application carries it. */
export async function findCertificate(db: Queryable, code: string): Promise<Certificate | null> {
  const { rows } = await db.query<CertificateRow>(CERTIFICATE_SQL, [code]);
  const row = rows[0];
  return row ? toCertificate(row) : null;
}
