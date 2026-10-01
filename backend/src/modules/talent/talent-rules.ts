import type { StudentSummary, TalentSignals, TalentSort } from '../../types/api.js';
import { escapeLike } from '../../lib/text.js';
import { skillKeys, skillsMatch } from '../shared/match-rules.js';
import { buildSignals, type TalentProfile } from '../shared/talent-profiles.js';

/**
 * Pure Talent search rules (docs/api-contract.md, "Talent search rules"): the exact skill filters that run after
 * the broad SQL pre-filter, the sort orders and paging. No I/O, so every rule is unit-testable.
 */

/** A search candidate from SQL plus its bulk-loaded evidence. */
export interface Candidate {
  readonly summary: StudentSummary;
  readonly createdAt: Date;
  readonly profile: TalentProfile;
}

export interface RankedCandidate {
  readonly summary: StudentSummary;
  readonly createdAt: Date;
  readonly signals: TalentSignals;
}

export interface RankOptions {
  /** The `skills` filter: the student needs at least one of them (self-reported or verified). */
  readonly skills: readonly string[];
  /** Project skills (forProject) or the skills filter; null = no match target. */
  readonly target: readonly string[] | null;
  readonly verifiedOnly: boolean;
  readonly sort: TalentSort | undefined;
}

/** `match` is the default with a target and falls back to `rating` without one. */
export function effectiveSort(sort: TalentSort | undefined, hasTarget: boolean): TalentSort {
  const chosen = sort ?? (hasTarget ? 'match' : 'rating');
  return chosen === 'match' && !hasTarget ? 'rating' : chosen;
}

/** True when the student has at least one of `skills`, self-reported or verified ("React" ~ "React & TypeScript"). */
export function hasAnySkill(profile: TalentProfile, skills: readonly string[]): boolean {
  return skills.some(
    (skill) =>
      profile.skills.some((own) => skillsMatch(skill, own)) || profile.verified.some((evidence) => skillsMatch(skill, evidence.name)),
  );
}

/** With a target: at least one target skill is verified. Without one: at least one completed project. */
export function passesVerifiedOnly(signals: TalentSignals, hasTarget: boolean): boolean {
  if (!hasTarget) return signals.stats.completedProjects > 0;
  return (signals.match?.skills ?? []).some((skill) => skill.level === 'verified');
}

type Comparator = (a: RankedCandidate, b: RankedCandidate) => number;

const byId: Comparator = (a, b) => a.summary.id.localeCompare(b.summary.id);

/** Rating desc with nulls last, then completed projects desc. */
const byRating: Comparator = (a, b) => {
  const ratingA = a.signals.stats.averageRating;
  const ratingB = b.signals.stats.averageRating;
  if (ratingA !== ratingB) {
    if (ratingA === null) return 1;
    if (ratingB === null) return -1;
    return ratingB - ratingA;
  }
  return b.signals.stats.completedProjects - a.signals.stats.completedProjects;
};

const byScore: Comparator = (a, b) => (b.signals.match?.score ?? 0) - (a.signals.match?.score ?? 0);
const byVerifiedCount: Comparator = (a, b) => b.signals.stats.verifiedSkills - a.signals.stats.verifiedSkills;
const byNewest: Comparator = (a, b) => b.createdAt.getTime() - a.createdAt.getTime();

const ORDERS: Record<TalentSort, readonly Comparator[]> = {
  match: [byScore, byRating, byId],
  rating: [byRating, byId],
  verified: [byVerifiedCount, byId],
  newest: [byNewest, byId],
};

function compareBy(comparators: readonly Comparator[]): Comparator {
  return (a, b) => {
    for (const compare of comparators) {
      const result = compare(a, b);
      if (result !== 0) return result;
    }
    return 0;
  };
}

/** Scores every candidate against the target, applies the exact skill filters and sorts; returns a new array. */
export function rankCandidates(candidates: readonly Candidate[], options: RankOptions): RankedCandidate[] {
  const hasTarget = options.target !== null && options.target.length > 0;
  const ranked = candidates
    .filter((candidate) => options.skills.length === 0 || hasAnySkill(candidate.profile, options.skills))
    .map((candidate) => ({
      summary: candidate.summary,
      createdAt: candidate.createdAt,
      signals: buildSignals(candidate.profile, hasTarget ? options.target : null),
    }))
    .filter((candidate) => !options.verifiedOnly || passesVerifiedOnly(candidate.signals, hasTarget));
  return [...ranked].sort(compareBy(ORDERS[effectiveSort(options.sort, hasTarget)]));
}

/** One page (1-based) of `items`. */
export function pageOf<T>(items: readonly T[], page: number, limit: number): T[] {
  const start = (page - 1) * limit;
  return items.slice(start, start + limit);
}

/**
 * Lower-cased LIKE patterns for the broad SQL pre-filter: one per key of every skill ("React & TypeScript" → the
 * whole name, "react" and "typescript"), so the pre-filter never drops a student the exact match would keep.
 */
export function skillPatterns(skills: readonly string[]): string[] {
  const keys = new Set(skills.flatMap((skill) => skillKeys(skill)));
  return [...keys].map((key) => `%${escapeLike(key)}%`);
}
