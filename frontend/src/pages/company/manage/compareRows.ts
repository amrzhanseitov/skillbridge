import type { Availability, RankedApplicant, SkillEvidenceLevel, SkillMatch } from '../../../api/types';
import { formatShortDate } from '../../../lib/format';

/**
 * The Compare applicants table as data (pure, unit-tested). Rows with a natural order (skills, match, rating,
 * verified projects, weekly hours) highlight their best value; university, applied date and motivation have none.
 */

/** A number to rank a column by (higher is better); null = nothing to rank. */
export type CompareRank = (applicant: RankedApplicant) => number | null;

export const COMPARE_RANKS = {
  match: (applicant) => applicant.signals.match?.score ?? null,
  rating: (applicant) => applicant.signals.stats.averageRating,
  verifiedProjects: (applicant) => applicant.signals.stats.completedProjects,
  availability: (applicant) => applicant.signals.availability.weeklyHours,
} as const satisfies Record<string, CompareRank>;

/**
 * Which columns hold the best (highest) value. Nothing is marked when there is nothing to prefer: a single column,
 * every column equal, no values at all, or a best of zero (e.g. everyone is missing the skill).
 */
export function bestFlags(values: readonly (number | null)[]): readonly boolean[] {
  const present = values.filter((value): value is number => value !== null);
  const top = present.length > 0 ? Math.max(...present) : 0;
  const everyoneTop = values.every((value) => value === top);
  if (values.length < 2 || top <= 0 || everyoneTop) return values.map(() => false);
  return values.map((value) => value === top);
}

/** Verified beats self-reported beats missing; between two verified skills, more projects win. */
const LEVEL_RANK: Record<SkillEvidenceLevel, number> = { verified: 100, self_reported: 1, missing: 0 };

function skillRank(skill: SkillMatch): number {
  return LEVEL_RANK[skill.level] + (skill.level === 'verified' ? skill.projectCount : 0);
}

/** The applicant's evidence for one project skill: the match breakdown, else the profile skills (case-insensitive). */
export function skillEvidence(applicant: RankedApplicant, skill: string): SkillMatch {
  const key = skill.toLowerCase();
  const scored = applicant.signals.match?.skills.find((entry) => entry.skill.toLowerCase() === key);
  if (scored) return scored;
  const claimed = applicant.student.skills.some((entry) => entry.toLowerCase() === key);
  return { skill, level: claimed ? 'self_reported' : 'missing', projectCount: 0, averageRating: null };
}

export interface SkillRow {
  readonly skill: string;
  /** One entry per applicant, in column order. */
  readonly cells: readonly SkillMatch[];
  readonly best: readonly boolean[];
}

/** One row per required skill of the project (all compared applicants applied to the same project). */
export function skillRows(applicants: readonly RankedApplicant[]): readonly SkillRow[] {
  const skills = applicants[0]?.project.skills ?? [];
  return skills.map((skill) => {
    const cells = applicants.map((applicant) => skillEvidence(applicant, skill));
    return { skill, cells, best: bestFlags(cells.map(skillRank)) };
  });
}

/** "10 h/week · Available now", "20 h/week · From Oct 15", or "Not shared" (only discoverable students share it). */
export function availabilityLabel(availability: Availability, today: string): string {
  const { weeklyHours, availableFrom } = availability;
  if (weeklyHours === null && availableFrom === null) return 'Not shared';
  const when = availableFrom !== null && availableFrom > today ? `From ${formatShortDate(availableFrom)}` : 'Available now';
  return weeklyHours === null ? when : `${weeklyHours} h/week · ${when}`;
}
