import type { AppConfig } from '../../config.js';
import { type Db, withTransaction } from '../../db/pool.js';
import { todayIsoDate } from '../../lib/dates.js';
import { conflict, notFound } from '../../lib/errors.js';
import type { PageMeta } from '../../lib/http.js';
import { logger } from '../../lib/logger.js';
import { companyIdOf } from '../../middleware/current-user.js';
import type { AuthUser } from '../auth/types.js';
import { PROJECT_NOT_FOUND } from '../projects/project-service.js';
import { loadTalentProfiles } from '../shared/talent-profiles.js';
import type { TalentCard, TalentFilters } from '../../types/api.js';
import { CANDIDATE_CAP, createTalentRepository, type CandidateRow, type TalentRepository } from './talent-repository.js';
import { pageOf, rankCandidates, type Candidate, type RankedCandidate } from './talent-rules.js';
import type { TalentSearchQuery } from './talent-schemas.js';
import { loadRelations, NO_RELATION } from './talent-sql.js';

/** Unverified companies may be served this many result cards per rolling 24 hours. */
export const DAILY_CARD_CAP = 300;
export const DAILY_CAP_MESSAGE = 'Unverified companies can view up to 300 student cards a day. Try again tomorrow';

export interface TalentPage {
  readonly items: readonly TalentCard[];
  readonly meta: PageMeta;
}

export interface TalentService {
  search(user: AuthUser, query: TalentSearchQuery): Promise<TalentPage>;
  filters(user: AuthUser): Promise<TalentFilters>;
}

/** Project skills (forProject, 404 unless it is the caller's) or the skills filter; null = no match target. */
async function resolveTarget(
  repo: TalentRepository,
  companyId: string,
  query: TalentSearchQuery,
): Promise<readonly string[] | null> {
  if (query.forProject) {
    const skills = await repo.projectSkills(query.forProject, companyId);
    if (!skills) throw notFound(PROJECT_NOT_FOUND);
    return skills;
  }
  const skills = query.skills ?? [];
  return skills.length > 0 ? skills : null;
}

async function assertUnderDailyCap(repo: TalentRepository, companyId: string): Promise<void> {
  if ((await repo.cardsServedLastDay(companyId)) >= DAILY_CARD_CAP) throw conflict(DAILY_CAP_MESSAGE);
}

/**
 * The authoritative cap step: re-checks the rolling-day count and records the page in one transaction under a
 * per-company lock, so concurrent searches at the boundary cannot all pass on the same stale count (409 otherwise).
 */
async function recordUnderDailyCap(db: Db, env: AppConfig['env'], companyId: string, cards: number): Promise<void> {
  await withTransaction(db, async (client) => {
    const tx = createTalentRepository(client, env);
    await tx.lockCardCap(companyId);
    await assertUnderDailyCap(tx, companyId);
    await tx.recordCardsServed(companyId, cards);
  });
}

function capped(rows: readonly CandidateRow[], companyId: string): readonly CandidateRow[] {
  if (rows.length <= CANDIDATE_CAP) return rows;
  logger.warn({ companyId, cap: CANDIDATE_CAP }, 'talent search hit the candidate cap');
  return rows.slice(0, CANDIDATE_CAP);
}

async function withProfiles(db: Db, rows: readonly CandidateRow[]): Promise<Candidate[]> {
  const profiles = await loadTalentProfiles(
    db,
    rows.map((row) => row.summary.id),
  );
  return rows.flatMap((row) => {
    const profile = profiles.get(row.summary.id);
    return profile ? [{ ...row, profile }] : [];
  });
}

async function toCards(db: Db, companyId: string, ranked: readonly RankedCandidate[], today: string): Promise<TalentCard[]> {
  const relations = await loadRelations(
    db,
    companyId,
    ranked.map((candidate) => candidate.summary.id),
    today,
  );
  return ranked.map((candidate) => ({
    student: candidate.summary,
    signals: candidate.signals,
    relation: relations.get(candidate.summary.id) ?? NO_RELATION,
  }));
}

export function createTalentService(db: Db, env: AppConfig['env']): TalentService {
  const repo = createTalentRepository(db, env);

  return {
    async search(user, query) {
      const companyId = companyIdOf(user);
      const verified = await repo.isVerifiedCompany(companyId);
      // Fast path only: skips the search when already capped; recordUnderDailyCap makes the final call.
      if (!verified) await assertUnderDailyCap(repo, companyId);
      const target = await resolveTarget(repo, companyId, query);
      const today = todayIsoDate();
      const rows = await repo.findCandidates({
        companyId,
        today,
        q: query.q,
        university: query.university,
        availableNow: query.availableNow ?? false,
        minRating: query.minRating,
        skills: query.skills ?? [],
        excludeProjectId: query.forProject,
      });
      const candidates = await withProfiles(db, capped(rows, companyId));
      const ranked = rankCandidates(candidates, {
        skills: query.skills ?? [],
        target,
        verifiedOnly: query.verifiedOnly ?? false,
        sort: query.sort,
      });
      const items = await toCards(db, companyId, pageOf(ranked, query.page, query.limit), today);
      if (!verified) await recordUnderDailyCap(db, env, companyId, items.length);
      return { items, meta: { total: ranked.length, page: query.page, limit: query.limit } };
    },

    filters: (user) => repo.filterOptions(companyIdOf(user)),
  };
}
