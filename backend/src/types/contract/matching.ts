import type { ProfileStats, VerifiedSkill } from './students.js';

/** Mirror of `frontend/src/api/contract/matching.ts` (field docs live there). */

export interface Availability {
  readonly weeklyHours: number | null;
  readonly availableFrom: string | null;
}

export type SkillEvidenceLevel = 'verified' | 'self_reported' | 'missing';
export type MatchLabel = 'strong' | 'good' | 'partial';

export interface SkillMatch {
  readonly skill: string;
  readonly level: SkillEvidenceLevel;
  readonly projectCount: number;
  readonly averageRating: number | null;
}

export interface MatchBreakdown {
  readonly score: number;
  readonly label: MatchLabel;
  readonly skills: readonly SkillMatch[];
}

export interface TalentSignals {
  readonly stats: ProfileStats;
  readonly topVerifiedSkills: readonly VerifiedSkill[];
  readonly match: MatchBreakdown | null;
  readonly location: string;
  readonly availability: Availability;
}
