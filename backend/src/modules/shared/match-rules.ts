import type { MatchBreakdown, MatchLabel, SkillMatch } from '../../types/api.js';

/**
 * The one scoring engine behind every match in the product: applicant cards and Talent search on the company
 * side, match chips, "Your fit" and recommendations on the student side (docs/api-contract.md, "Matching").
 * Pure functions only; the evidence is loaded by `talent-profiles.ts`.
 */

/** A skill verified by company reviews of completed projects, aggregated per skill. */
export interface VerifiedEvidence {
  readonly name: string;
  /** Distinct completed applications whose review verified the skill. */
  readonly projectCount: number;
  /** Average rating of those reviews, one decimal. */
  readonly averageRating: number;
}

/** Students see match chips (and get recommendations) only from this score up; companies see every score. */
export const STUDENT_MATCH_MIN = 40;

const STRONG_MIN = 80;
const GOOD_MIN = 50;
/** A verified skill counts in full only when its reviews average at least this. */
const HIGH_RATING_MIN = 4;

/** Credits in tenths, so the score is exact integer arithmetic. */
const CREDIT_TENTHS = { verifiedHigh: 10, verifiedLow: 8, selfReported: 4, missing: 0 } as const;

/**
 * Separators inside one skill name: "&", "/", ",", the word "and", and "+" when it stands between words
 * ("HTML+CSS", "Node.js + Express"), so a trailing or doubled "+" stays part of the name ("C++" is not "C").
 */
const SKILL_SEPARATOR = /\s*(?:&|\/|,|\band\b)\s*|\s+\+\s*|\s*\+\s+|(?<=\w)\+(?=\w)/;

/** Trim, collapse inner whitespace, lowercase. */
export function normSkill(skill: string): string {
  return skill.trim().replace(/\s+/g, ' ').toLowerCase();
}

/** The whole name plus each part of a compound name: "React & TypeScript" → react & typescript, react, typescript. */
export function skillKeys(skill: string): readonly string[] {
  const whole = normSkill(skill);
  const parts = whole
    .split(SKILL_SEPARATOR)
    .map((part) => part.trim())
    .filter(Boolean);
  return [...new Set([whole, ...parts])];
}

/** True when the two names share a key ("React" matches a verified "React & TypeScript"). */
export function skillsMatch(a: string, b: string): boolean {
  const keysOfA = new Set(skillKeys(a));
  return skillKeys(b).some((key) => keysOfA.has(key));
}

export function matchLabel(score: number): MatchLabel {
  if (score >= STRONG_MIN) return 'strong';
  if (score >= GOOD_MIN) return 'good';
  return 'partial';
}

function uniqueTargets(targetSkills: readonly string[]): readonly string[] {
  const seen = new Set<string>();
  return targetSkills.filter((skill) => {
    const key = normSkill(skill);
    if (key === '' || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

/** The strongest evidence for a target: most projects first, then the best average rating. */
function bestEvidence(target: string, verified: readonly VerifiedEvidence[]): VerifiedEvidence | null {
  return verified
    .filter((evidence) => skillsMatch(target, evidence.name))
    .reduce<VerifiedEvidence | null>((best, evidence) => {
      if (!best) return evidence;
      if (evidence.projectCount !== best.projectCount) return evidence.projectCount > best.projectCount ? evidence : best;
      return evidence.averageRating > best.averageRating ? evidence : best;
    }, null);
}

function matchSkill(target: string, selfSkills: readonly string[], verified: readonly VerifiedEvidence[]): SkillMatch {
  const evidence = bestEvidence(target, verified);
  if (evidence) {
    return { skill: target, level: 'verified', projectCount: evidence.projectCount, averageRating: evidence.averageRating };
  }
  const selfReported = selfSkills.some((skill) => skillsMatch(target, skill));
  return { skill: target, level: selfReported ? 'self_reported' : 'missing', projectCount: 0, averageRating: null };
}

function creditTenths(match: SkillMatch): number {
  if (match.level === 'verified') {
    const rating = match.averageRating ?? 0;
    return rating >= HIGH_RATING_MIN ? CREDIT_TENTHS.verifiedHigh : CREDIT_TENTHS.verifiedLow;
  }
  return match.level === 'self_reported' ? CREDIT_TENTHS.selfReported : CREDIT_TENTHS.missing;
}

/**
 * Scores a student's evidence against target skills (a project's skills, or a Talent skill filter).
 * null when there are no targets. One SkillMatch per target, in target order and spelling.
 */
export function scoreMatch(
  targetSkills: readonly string[],
  selfSkills: readonly string[],
  verified: readonly VerifiedEvidence[],
): MatchBreakdown | null {
  const targets = uniqueTargets(targetSkills);
  if (targets.length === 0) return null;
  const skills = targets.map((target) => matchSkill(target, selfSkills, verified));
  const tenths = skills.reduce((sum, skill) => sum + creditTenths(skill), 0);
  const score = Math.round((tenths * 10) / targets.length);
  return { score, label: matchLabel(score), skills };
}
