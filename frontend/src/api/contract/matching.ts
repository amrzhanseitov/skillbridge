import type { ProfileStats, VerifiedSkill } from './students.js';

/**
 * v0.0.2 shared matching engine output. The same scores appear on the company side (applicants, Talent) and the
 * student side (match chips, "Your fit", recommendations); see docs/api-contract.md "Matching".
 */

export interface Availability {
  /** Hours per week (1–60); null = not specified. */
  readonly weeklyHours: number | null;
  /** YYYY-MM-DD; null = available now (a date that has passed also means available now). */
  readonly availableFrom: string | null;
}

export type SkillEvidenceLevel = 'verified' | 'self_reported' | 'missing';
/** strong ≥ 80, good 50–79, partial < 50. */
export type MatchLabel = 'strong' | 'good' | 'partial';

export interface SkillMatch {
  /** Target (project) skill, in the project's spelling. */
  readonly skill: string;
  readonly level: SkillEvidenceLevel;
  /** Completed projects that verified it; 0 unless verified. */
  readonly projectCount: number;
  /** Average rating of those reviews (one decimal); null unless verified. */
  readonly averageRating: number | null;
}

export interface MatchBreakdown {
  /** 0–100. */
  readonly score: number;
  readonly label: MatchLabel;
  /** One entry per target skill, in target order. */
  readonly skills: readonly SkillMatch[];
}

/** Evidence about a student shown to companies (Talent cards and applicants). Never includes email or GPA. */
export interface TalentSignals {
  readonly stats: ProfileStats;
  /** Passport order (projectCount desc, name); max 6. */
  readonly topVerifiedSkills: readonly VerifiedSkill[];
  /** Against the project (or skills) in context; null when there is no target. */
  readonly match: MatchBreakdown | null;
  readonly location: string;
  /** {null, null} unless the student is discoverable (opted in to be found). */
  readonly availability: Availability;
}
