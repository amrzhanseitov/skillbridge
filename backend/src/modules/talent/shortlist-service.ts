import { type Db, withTransaction } from '../../db/pool.js';
import { todayIsoDate } from '../../lib/dates.js';
import { conflict, notFound } from '../../lib/errors.js';
import { companyIdOf } from '../../middleware/current-user.js';
import type { AuthUser } from '../auth/types.js';
import { canCompanyReach } from '../shared/privacy.js';
import { buildSignals, emptySignals, loadTalentProfiles } from '../shared/talent-profiles.js';
import { STUDENT_NOT_FOUND } from '../students/student-service.js';
import type { ShortlistEntry, ShortlistMark } from '../../types/api.js';
import { toIso } from '../shared/rows.js';
import { createShortlistRepository, type ShortlistListFilter } from './shortlist-repository.js';
import type { ShortlistChanges } from './talent-schemas.js';
import { loadRelations, NO_RELATION, toStudentSummary } from './talent-sql.js';

/** A company keeps at most this many students on its shortlist (hidden rows count too). */
export const SHORTLIST_MAX = 200;
export const SHORTLIST_FULL = `Your shortlist is full (${SHORTLIST_MAX})`;

export interface ShortlistService {
  list(user: AuthUser, filter: ShortlistListFilter): Promise<ShortlistEntry[]>;
  marks(user: AuthUser): Promise<ShortlistMark[]>;
  /** Idempotent upsert; 404 unless the company can reach the student, 409 when a new row would exceed the cap. */
  save(user: AuthUser, studentId: string, changes: ShortlistChanges): Promise<ShortlistMark>;
  /** Idempotent. */
  remove(user: AuthUser, studentId: string): Promise<void>;
}

export function createShortlistService(db: Db): ShortlistService {
  const repo = createShortlistRepository(db);

  return {
    async list(user, filter) {
      const companyId = companyIdOf(user);
      const rows = await repo.list(companyId, filter);
      const ids = rows.map((row) => row.student_id);
      const profiles = await loadTalentProfiles(db, ids);
      const relations = await loadRelations(db, companyId, ids, todayIsoDate());
      return rows.map((row) => {
        const profile = profiles.get(row.student_id);
        return {
          student: toStudentSummary(row),
          signals: profile ? buildSignals(profile, null) : emptySignals(),
          relation: relations.get(row.student_id) ?? NO_RELATION,
          note: row.note,
          tags: row.tags,
          addedAt: toIso(row.created_at),
          updatedAt: toIso(row.updated_at),
        };
      });
    },

    marks: (user) => repo.marks(companyIdOf(user)),

    async save(user, studentId, changes) {
      const companyId = companyIdOf(user);
      if (!(await canCompanyReach(db, studentId, companyId))) throw notFound(STUDENT_NOT_FOUND);
      return withTransaction(db, async (client) => {
        const tx = createShortlistRepository(client);
        await tx.lockCompany(companyId);
        if (!(await tx.has(companyId, studentId)) && (await tx.count(companyId)) >= SHORTLIST_MAX) {
          throw conflict(SHORTLIST_FULL);
        }
        return tx.upsert({ companyId, studentId, addedBy: user.id, note: changes.note, tags: changes.tags });
      });
    },

    async remove(user, studentId) {
      await repo.remove(companyIdOf(user), studentId);
    },
  };
}
