/**
 * Column lists shared by the domain repositories. Every alias is prefixed with its entity so
 * joined rows never collide; the matching row types and mappers live in `rows.ts`.
 * Tables are expected to be aliased as: c = companies, p = projects, s = submissions, r = reviews.
 */

export const COMPANY_SUMMARY_COLUMNS = `
  c.id AS company_id, c.name AS company_name, c.logo_url AS company_logo_url,
  c.is_verified AS company_is_verified, c.industry AS company_industry`;

export const COMPANY_DETAILS_COLUMNS = `${COMPANY_SUMMARY_COLUMNS},
  c.description AS company_description, c.website AS company_website,
  c.tagline AS company_tagline, c.headquarters AS company_headquarters, c.team_size AS company_team_size`;

/** `deadline` is formatted in SQL: pg would otherwise turn a DATE into a timezone-shifted JS Date. */
export const PROJECT_COLUMNS = `
  p.id AS project_id, p.title AS project_title, p.category AS project_category, p.skills AS project_skills,
  p.duration_weeks AS project_duration_weeks, to_char(p.deadline, 'YYYY-MM-DD') AS project_deadline,
  p.work_format AS project_work_format, p.location AS project_location, p.is_paid AS project_is_paid,
  p.stipend_usd AS project_stipend_usd, p.status AS project_status, p.created_at AS project_created_at`;

export const SUBMISSION_COLUMNS = `
  s.link_url AS submission_link_url, s.notes AS submission_notes, s.submitted_at AS submission_submitted_at`;

export const REVIEW_COLUMNS = `
  r.rating AS review_rating, r.feedback AS review_feedback, r.verified_skills AS review_verified_skills,
  r.created_at AS review_created_at, r.certificate_code AS review_certificate_code`;

/** Applications that count as applicants everywhere in the product (withdrawn ones do not). */
export const APPLICANT_COUNT = `
  (SELECT count(*)::int FROM applications x WHERE x.project_id = p.id AND x.status <> 'withdrawn')`;
