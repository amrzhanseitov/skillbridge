import type { AppConfig } from '../../config.js';
import type { Queryable } from '../../db/pool.js';
import { escapeLike } from '../../lib/text.js';
import type { StudentSummary, TalentFilters } from '../../types/api.js';
import { demoStudentsVisibleTo, discoverableBy } from '../shared/privacy.js';
import { skillPatterns } from './talent-rules.js';
import {
  andParam,
  andParams,
  invitationStatusSql,
  sqlWhere,
  STUDENT_SUMMARY_COLUMNS,
  type SqlWhere,
  type StudentSummaryRow,
  toStudentSummary,
  whereClause,
} from './talent-sql.js';

/** Talent search SQL: candidates (hard filters only), filter options, the target project and the daily card cap. */

/** At most this many candidates are scored in TypeScript per search (scoring in SQL is planned for v0.0.3). */
export const CANDIDATE_CAP = 1000;
const FILTER_SKILLS_MAX = 40;
const FILTER_UNIVERSITIES_MAX = 30;

export interface CandidateFilter {
  readonly companyId: string;
  readonly today: string;
  readonly q?: string;
  readonly university?: string;
  readonly availableNow: boolean;
  readonly minRating?: number;
  /** The `skills` filter; empty = no skill pre-filter. */
  readonly skills: readonly string[];
  /** Hides students with a live application or a pending/accepted invitation for this project. */
  readonly excludeProjectId?: string;
}

export interface CandidateRow {
  readonly summary: StudentSummary;
  readonly createdAt: Date;
}

interface CandidateSqlRow extends StudentSummaryRow {
  readonly created_at: Date;
}

/** Collapses whitespace so "React  Native" still matches the key "react native". */
const normalized = (column: string) => `regexp_replace(${column}, '\\s+', ' ', 'g')`;

function skillCondition(patterns: string): string {
  return `(EXISTS (SELECT 1 FROM unnest(sp.skills) AS own(name) WHERE ${normalized('own.name')} ILIKE ANY(${patterns}::text[]))
    OR EXISTS (SELECT 1 FROM applications sa JOIN reviews sr ON sr.application_id = sa.id
      CROSS JOIN LATERAL unnest(sr.verified_skills) AS sv(name)
      WHERE sa.student_id = u.id AND sa.status = 'completed' AND ${normalized('sv.name')} ILIKE ANY(${patterns}::text[])))`;
}

function excludeProjectCondition(project: string, today: string): string {
  return `NOT EXISTS (SELECT 1 FROM applications xa
      WHERE xa.project_id = ${project} AND xa.student_id = u.id AND xa.status <> 'withdrawn')
    AND NOT EXISTS (SELECT 1 FROM project_invitations xi JOIN projects xp ON xp.id = xi.project_id
      WHERE xi.project_id = ${project} AND xi.student_id = u.id
        AND ${invitationStatusSql('xi', 'xp', today)} IN ('pending', 'accepted'))`;
}

/** Findable students of the company: opted in, public, not blocked, and the production demo rule. */
function findableWhere(env: AppConfig['env'], companyId: string): SqlWhere {
  return sqlWhere([companyId], ["u.role = 'student'", discoverableBy('$1'), demoStudentsVisibleTo(env, '$1')]);
}

type FilterStep = (where: SqlWhere, filter: CandidateFilter) => SqlWhere;

const SEARCH_STEPS: readonly FilterStep[] = [
  (where, { q }) =>
    q ? andParam(where, `%${escapeLike(q)}%`, (p) => `(u.full_name ILIKE ${p} OR sp.headline ILIKE ${p} OR sp.university ILIKE ${p})`) : where,
  (where, { university }) => (university ? andParam(where, `%${escapeLike(university)}%`, (p) => `sp.university ILIKE ${p}`) : where),
  (where, { availableNow, today }) =>
    availableNow ? andParam(where, today, (p) => `(sp.available_from IS NULL OR sp.available_from <= ${p}::date)`) : where,
  (where, { minRating }) =>
    minRating === undefined
      ? where
      : andParam(
          where,
          minRating,
          (p) => `(SELECT round(avg(mr.rating), 1) FROM applications ma JOIN reviews mr ON mr.application_id = ma.id
            WHERE ma.student_id = u.id AND ma.status = 'completed') >= ${p}`,
        ),
  (where, { skills }) => (skills.length > 0 ? andParam(where, skillPatterns(skills), skillCondition) : where),
  (where, { excludeProjectId, today }) =>
    excludeProjectId
      ? andParams(where, [excludeProjectId, today], ([project = '', day = '']) => excludeProjectCondition(project, day))
      : where,
];

function withSearchFilters(base: SqlWhere, filter: CandidateFilter): SqlWhere {
  return SEARCH_STEPS.reduce((where, step) => step(where, filter), base);
}

export interface TalentRepository {
  /** Hard-filtered candidates, newest first; at most CANDIDATE_CAP + 1 rows so the caller can log the cap. */
  findCandidates(filter: CandidateFilter): Promise<CandidateRow[]>;
  filterOptions(companyId: string): Promise<TalentFilters>;
  /** Skills of one of the company's projects, or null when it is not theirs. */
  projectSkills(projectId: string, companyId: string): Promise<readonly string[] | null>;
  isVerifiedCompany(companyId: string): Promise<boolean>;
  /** Serialises the daily-cap check and record of one company for the rest of the current transaction. */
  lockCardCap(companyId: string): Promise<void>;
  cardsServedLastDay(companyId: string): Promise<number>;
  recordCardsServed(companyId: string, cards: number): Promise<void>;
}

async function filterOptions(db: Queryable, env: AppConfig['env'], companyId: string): Promise<TalentFilters> {
  const where = findableWhere(env, companyId);
  const findable = `findable AS (
    SELECT u.id, sp.skills, sp.university FROM users u JOIN student_profiles sp ON sp.user_id = u.id ${whereClause(where)})`;
  const skills = await db.query<{ name: string }>(
    `WITH ${findable},
     named AS (
       SELECT f.id AS student_id, btrim(own.name) AS name FROM findable f CROSS JOIN LATERAL unnest(f.skills) AS own(name)
       UNION ALL
       SELECT f.id, btrim(v.name) FROM findable f
       JOIN applications a ON a.student_id = f.id AND a.status = 'completed'
       JOIN reviews r ON r.application_id = a.id
       CROSS JOIN LATERAL unnest(r.verified_skills) AS v(name)
     )
     SELECT mode() WITHIN GROUP (ORDER BY name) AS name
     FROM named WHERE name <> ''
     GROUP BY lower(${normalized('name')})
     ORDER BY count(DISTINCT student_id) DESC, lower(${normalized('name')})
     LIMIT ${FILTER_SKILLS_MAX}`,
    [...where.params],
  );
  const universities = await db.query<{ name: string }>(
    `WITH ${findable}
     SELECT mode() WITHIN GROUP (ORDER BY btrim(university)) AS name
     FROM findable WHERE btrim(university) <> ''
     GROUP BY lower(btrim(university))
     ORDER BY count(*) DESC, lower(btrim(university))
     LIMIT ${FILTER_UNIVERSITIES_MAX}`,
    [...where.params],
  );
  return { skills: skills.rows.map((row) => row.name), universities: universities.rows.map((row) => row.name) };
}

export function createTalentRepository(db: Queryable, env: AppConfig['env']): TalentRepository {
  return {
    async findCandidates(filter) {
      const where = withSearchFilters(findableWhere(env, filter.companyId), filter);
      const { rows } = await db.query<CandidateSqlRow>(
        `SELECT ${STUDENT_SUMMARY_COLUMNS}, u.created_at
         FROM users u JOIN student_profiles sp ON sp.user_id = u.id
         ${whereClause(where)}
         ORDER BY u.created_at DESC, u.id
         LIMIT ${CANDIDATE_CAP + 1}`,
        [...where.params],
      );
      return rows.map((row) => ({ summary: toStudentSummary(row), createdAt: row.created_at }));
    },

    filterOptions: (companyId) => filterOptions(db, env, companyId),

    async projectSkills(projectId, companyId) {
      const { rows } = await db.query<{ skills: string[] }>('SELECT skills FROM projects WHERE id = $1 AND company_id = $2', [
        projectId,
        companyId,
      ]);
      return rows[0]?.skills ?? null;
    },

    async isVerifiedCompany(companyId) {
      const { rows } = await db.query<{ is_verified: boolean }>('SELECT is_verified FROM companies WHERE id = $1', [companyId]);
      return rows[0]?.is_verified ?? false;
    },

    async lockCardCap(companyId) {
      await db.query(`SELECT pg_advisory_xact_lock(hashtextextended('talent_views:' || $1::text, 0))`, [companyId]);
    },

    async cardsServedLastDay(companyId) {
      const { rows } = await db.query<{ cards: number }>(
        `SELECT COALESCE(sum(cards), 0)::int AS cards FROM talent_views
         WHERE company_id = $1 AND created_at > now() - interval '24 hours'`,
        [companyId],
      );
      return rows[0]?.cards ?? 0;
    },

    async recordCardsServed(companyId, cards) {
      if (cards <= 0) return;
      await db.query('INSERT INTO talent_views (company_id, cards) VALUES ($1, $2)', [companyId, cards]);
    },
  };
}

