import { roundTo, uniqueCaseInsensitive } from '../../lib/text.js';
import type {
  CompletedProjectEvidence,
  ProfileCompletion,
  ProfileStats,
  SkillPassport,
  StudentProfile,
  VerifiedSkill,
} from '../../types/api.js';

/** Pure business rules of the Skill Passport and the profile-completion meter. */

const MATCH_BY_COUNT: readonly number[] = [0, 50, 75, 90];
const MATCH_STEP_AFTER_THREE = 2;
const MATCH_CAP = 98;

/** 1 project → 50, 2 → 75, 3 → 90, then +2 per extra project, capped at 98. */
export function matchPercent(projectCount: number): number {
  if (projectCount <= 0) return 0;
  const direct = MATCH_BY_COUNT[projectCount];
  if (direct !== undefined) return direct;
  const three = MATCH_BY_COUNT[3] ?? 0;
  return Math.min(MATCH_CAP, three + (projectCount - 3) * MATCH_STEP_AFTER_THREE);
}

interface CompletionRule {
  readonly weight: number;
  readonly tip: string;
  readonly isFilled: (profile: StudentProfile) => boolean;
}

const filled = (value: string | null): boolean => value !== null && value.trim() !== '';

/** Weights sum to 100; the order of the rules is the order of the tips. */
const COMPLETION_RULES: readonly CompletionRule[] = [
  { weight: 10, tip: 'Add a profile photo', isFilled: (p) => filled(p.avatarUrl) },
  { weight: 10, tip: 'Add your headline', isFilled: (p) => filled(p.headline) },
  { weight: 10, tip: 'Add your location', isFilled: (p) => filled(p.location) },
  { weight: 15, tip: 'Write a short bio', isFilled: (p) => filled(p.about) },
  { weight: 20, tip: 'Add your education', isFilled: (p) => filled(p.university) && filled(p.degree) },
  { weight: 20, tip: 'Add at least 3 skills', isFilled: (p) => p.skills.length >= 3 },
  { weight: 7.5, tip: 'Add custom portfolio project link', isFilled: (p) => filled(p.portfolioUrl) },
  { weight: 7.5, tip: 'Link verified GitHub repository', isFilled: (p) => filled(p.githubUrl) },
];

export function profileCompletion(profile: StudentProfile): ProfileCompletion {
  const done = COMPLETION_RULES.filter((rule) => rule.isFilled(profile));
  const missing = COMPLETION_RULES.filter((rule) => !rule.isFilled(profile)).map((rule) => rule.tip);
  const percent = Math.round(done.reduce((sum, rule) => sum + rule.weight, 0));
  return { percent, missing };
}

/**
 * Counts, per skill, how many completed projects verified it. Skills are merged case-insensitively
 * and keep the spelling of the most recent review (evidence is newest first).
 */
export function aggregateVerifiedSkills(evidence: readonly CompletedProjectEvidence[]): VerifiedSkill[] {
  const counts = new Map<string, { readonly name: string; readonly count: number }>();
  for (const item of evidence) {
    for (const skill of uniqueCaseInsensitive(item.review.verifiedSkills)) {
      const key = skill.toLowerCase();
      const current = counts.get(key);
      counts.set(key, { name: current?.name ?? skill, count: (current?.count ?? 0) + 1 });
    }
  }
  return [...counts.values()]
    .map(({ name, count }) => ({ name, projectCount: count, matchPercent: matchPercent(count) }))
    .sort((a, b) => b.projectCount - a.projectCount || a.name.localeCompare(b.name, 'en'));
}

export function profileStats(
  evidence: readonly CompletedProjectEvidence[],
  verifiedSkills: readonly VerifiedSkill[],
): ProfileStats {
  const ratings = evidence.map((item) => item.review.rating);
  const averageRating =
    ratings.length > 0 ? roundTo(ratings.reduce((sum, rating) => sum + rating, 0) / ratings.length, 1) : null;
  return { completedProjects: evidence.length, verifiedSkills: verifiedSkills.length, averageRating };
}

export function buildPassport(profile: StudentProfile, evidence: readonly CompletedProjectEvidence[]): SkillPassport {
  const verifiedSkills = aggregateVerifiedSkills(evidence);
  return {
    profile,
    stats: profileStats(evidence, verifiedSkills),
    verifiedSkills,
    completedProjects: evidence,
  };
}
