import type { Db, Queryable } from '../../db/pool.js';
import { withTransaction } from '../../db/pool.js';
import { todayIsoDate } from '../../lib/dates.js';
import { notFound } from '../../lib/errors.js';
import type { StudentVisibility, UpdateVisibilityInput } from '../../types/api.js';
import { createVisibilityRepository } from './visibility-repository.js';
import { applyVisibilityChanges } from './visibility-rules.js';

export const STUDENT_NOT_FOUND = 'Student not found';
export const COMPANY_NOT_FOUND = 'Company not found';

/** The student's own privacy settings: discoverability, profile visibility, GPA, availability and blocks. */
export interface VisibilityService {
  /** The owner's settings with the blocked companies (most recent first). */
  visibility(studentId: string): Promise<StudentVisibility>;
  /** Applies the given fields (omitted = keep); creates the profile row when it is missing. */
  updateVisibility(studentId: string, changes: UpdateVisibilityInput): Promise<StudentVisibility>;
  /** Idempotent; 404 `Company not found` for an unknown company. The company is never told. */
  blockCompany(studentId: string, companyId: string): Promise<StudentVisibility>;
  /** Idempotent, also for unknown companies. */
  unblockCompany(studentId: string, companyId: string): Promise<StudentVisibility>;
}

async function visibilityOf(db: Queryable, studentId: string): Promise<StudentVisibility> {
  const repository = createVisibilityRepository(db);
  const settings = await repository.findSettings(studentId);
  if (!settings) throw notFound(STUDENT_NOT_FOUND);
  return { ...settings, blockedCompanies: await repository.listBlockedCompanies(studentId) };
}

export function createVisibilityService(db: Db): VisibilityService {
  const visibility = createVisibilityRepository(db);

  return {
    visibility: (studentId) => visibilityOf(db, studentId),

    async updateVisibility(studentId, changes) {
      await withTransaction(db, async (client) => {
        const repository = createVisibilityRepository(client);
        await repository.ensureProfileRow(studentId);
        const current = await repository.findSettings(studentId, { lock: true });
        if (!current) throw notFound(STUDENT_NOT_FOUND);
        await repository.saveSettings(studentId, applyVisibilityChanges(current, changes, todayIsoDate()));
      });
      return visibilityOf(db, studentId);
    },

    async blockCompany(studentId, companyId) {
      if (!(await visibility.block(studentId, companyId))) throw notFound(COMPANY_NOT_FOUND);
      return visibilityOf(db, studentId);
    },

    async unblockCompany(studentId, companyId) {
      await visibility.unblock(studentId, companyId);
      return visibilityOf(db, studentId);
    },
  };
}
