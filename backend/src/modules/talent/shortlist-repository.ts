import type { Queryable } from '../../db/pool.js';
import { escapeLike } from '../../lib/text.js';
import type { ShortlistMark } from '../../types/api.js';
import { toIso } from '../shared/rows.js';
import { companyCanReach } from '../shared/privacy.js';
import {
  andParam,
  sqlWhere,
  STUDENT_SUMMARY_COLUMNS,
  type SqlWhere,
  type StudentSummaryRow,
  whereClause,
} from './talent-sql.js';

/**
 * The company's private shortlist (`company_shortlist`). Reads only return rows whose student the company can
 * currently reach (companyCanReach); hidden rows and their notes stay stored and reappear once reachable again.
 * Notes and tags are read here and nowhere else.
 */

export interface ShortlistRow extends StudentSummaryRow {
  readonly note: string;
  readonly tags: string[];
  readonly created_at: Date;
  readonly updated_at: Date;
}

interface MarkRow {
  readonly student_id: string;
  readonly note: string;
  readonly tags: string[];
  readonly updated_at: Date;
}

export interface ShortlistListFilter {
  readonly tag?: string;
  readonly q?: string;
}

export interface ShortlistUpsert {
  readonly companyId: string;
  readonly studentId: string;
  readonly addedBy: string;
  /** undefined keeps the stored value (a new row starts with ''). */
  readonly note?: string;
  /** undefined keeps the stored value (a new row starts with []). */
  readonly tags?: readonly string[];
}

export function toShortlistMark(row: MarkRow): ShortlistMark {
  return { studentId: row.student_id, note: row.note, tags: row.tags, updatedAt: toIso(row.updated_at) };
}

const FROM_REACHABLE = `
  FROM company_shortlist s
  JOIN users u ON u.id = s.student_id AND u.role = 'student'
  LEFT JOIN student_profiles sp ON sp.user_id = u.id`;

function reachableWhere(companyId: string): SqlWhere {
  return sqlWhere([companyId], ['s.company_id = $1', companyCanReach('$1')]);
}

function listWhere(companyId: string, filter: ShortlistListFilter): SqlWhere {
  const base = reachableWhere(companyId);
  const withTag = filter.tag
    ? andParam(base, filter.tag.toLowerCase(), (p) => `EXISTS (SELECT 1 FROM unnest(s.tags) AS t(tag) WHERE lower(t.tag) = ${p})`)
    : base;
  return filter.q ? andParam(withTag, `%${escapeLike(filter.q)}%`, (p) => `u.full_name ILIKE ${p}`) : withTag;
}

const ORDER = 'ORDER BY s.created_at DESC, s.student_id';

async function listRows(db: Queryable, companyId: string, filter: ShortlistListFilter): Promise<ShortlistRow[]> {
  const where = listWhere(companyId, filter);
  const { rows } = await db.query<ShortlistRow>(
    `SELECT ${STUDENT_SUMMARY_COLUMNS}, s.note, s.tags, s.created_at, s.updated_at ${FROM_REACHABLE}
     ${whereClause(where)} ${ORDER}`,
    [...where.params],
  );
  return rows;
}

/** Idempotent upsert: omitted fields keep their stored value; a new row starts with '' and []. */
async function upsertRow(db: Queryable, input: ShortlistUpsert): Promise<ShortlistMark> {
  const { rows } = await db.query<MarkRow>(
    `INSERT INTO company_shortlist (company_id, student_id, note, tags, added_by)
     VALUES ($1, $2, COALESCE($3::text, ''), COALESCE($4::text[], '{}'), $5)
     ON CONFLICT (company_id, student_id) DO UPDATE SET
       note = COALESCE($3::text, company_shortlist.note),
       tags = COALESCE($4::text[], company_shortlist.tags),
       updated_at = now()
     RETURNING student_id, note, tags, updated_at`,
    [input.companyId, input.studentId, input.note ?? null, input.tags ? [...input.tags] : null, input.addedBy],
  );
  const row = rows[0];
  if (!row) throw new Error('Shortlist upsert returned no row');
  return toShortlistMark(row);
}

export interface ShortlistRepository {
  list(companyId: string, filter: ShortlistListFilter): Promise<ShortlistRow[]>;
  marks(companyId: string): Promise<ShortlistMark[]>;
  /** Serialises shortlist writes of one company for the rest of the current transaction. */
  lockCompany(companyId: string): Promise<void>;
  has(companyId: string, studentId: string): Promise<boolean>;
  /** Every stored row, reachable or not (the 200-row cap counts hidden rows too). */
  count(companyId: string): Promise<number>;
  upsert(input: ShortlistUpsert): Promise<ShortlistMark>;
  remove(companyId: string, studentId: string): Promise<void>;
}

export function createShortlistRepository(db: Queryable): ShortlistRepository {
  return {
    list: (companyId, filter) => listRows(db, companyId, filter),

    async marks(companyId) {
      const where = reachableWhere(companyId);
      const { rows } = await db.query<MarkRow>(
        `SELECT s.student_id, s.note, s.tags, s.updated_at ${FROM_REACHABLE} ${whereClause(where)} ${ORDER}`,
        [...where.params],
      );
      return rows.map(toShortlistMark);
    },

    async lockCompany(companyId) {
      await db.query(`SELECT pg_advisory_xact_lock(hashtextextended('company_shortlist:' || $1::text, 0))`, [companyId]);
    },

    async has(companyId, studentId) {
      const { rowCount } = await db.query('SELECT 1 FROM company_shortlist WHERE company_id = $1 AND student_id = $2', [
        companyId,
        studentId,
      ]);
      return (rowCount ?? 0) > 0;
    },

    async count(companyId) {
      const { rows } = await db.query<{ count: number }>('SELECT count(*)::int AS count FROM company_shortlist WHERE company_id = $1', [
        companyId,
      ]);
      return rows[0]?.count ?? 0;
    },

    upsert: (input) => upsertRow(db, input),

    async remove(companyId, studentId) {
      await db.query('DELETE FROM company_shortlist WHERE company_id = $1 AND student_id = $2', [companyId, studentId]);
    },
  };
}
