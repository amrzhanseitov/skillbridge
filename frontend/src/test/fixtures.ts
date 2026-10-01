/**
 * Shared v0.0.2 DTO builders for tests (every track): defaults for the new required fields so page fixtures stay
 * small. Only imported by tests and test fixtures.
 */
import type {
  ApplicationWorkflowFields,
  Availability,
  CompanyDetails,
  MatchBreakdown,
  MatchLabel,
  ProfileStats,
  SkillEvidenceLevel,
  SkillMatch,
  StudentVisibility,
  TalentSignals,
} from '../api/types';

export const EMPTY_AVAILABILITY: Availability = { weeklyHours: null, availableFrom: null };

export const EMPTY_STATS: ProfileStats = { completedProjects: 0, verifiedSkills: 0, averageRating: null };

/** Workflow fields of an application that has not started yet (MyApplication / CompanyApplicant). */
export const WORKFLOW_DEFAULTS: ApplicationWorkflowFields = {
  source: 'marketplace',
  acceptedAt: null,
  dueDate: null,
  revisionCount: 0,
  decisionReason: '',
  lastChangeRequest: null,
};

/** Company brand fields when the company has not filled them in. */
export const BRAND_DEFAULTS: Pick<CompanyDetails, 'tagline' | 'headquarters' | 'teamSize'> = {
  tagline: '',
  headquarters: '',
  teamSize: '',
};

/** A review's certificate code (12 characters, 0–9 and A–F). */
export const TEST_CERTIFICATE_CODE = 'A1B2C3D4E5F6';

export function emptySignals(overrides: Partial<TalentSignals> = {}): TalentSignals {
  return {
    stats: EMPTY_STATS,
    topVerifiedSkills: [],
    match: null,
    location: '',
    availability: EMPTY_AVAILABILITY,
    ...overrides,
  };
}

export function skillMatch(
  skill: string,
  level: SkillEvidenceLevel,
  projectCount = level === 'verified' ? 1 : 0,
  averageRating: number | null = level === 'verified' ? 5 : null,
): SkillMatch {
  return { skill, level, projectCount, averageRating };
}

function labelFor(score: number): MatchLabel {
  if (score >= 80) return 'strong';
  if (score >= 50) return 'good';
  return 'partial';
}

/** A match with the given score; the label follows the engine thresholds (strong ≥ 80, good ≥ 50). */
export function makeMatch(score: number, skills: readonly SkillMatch[] = []): MatchBreakdown {
  return { score, label: labelFor(score), skills };
}

/** The owner's visibility settings as a new student has them (public, not discoverable). */
export function makeVisibility(overrides: Partial<StudentVisibility> = {}): StudentVisibility {
  return {
    discoverable: false,
    discoverableSince: null,
    profileVisibility: 'public',
    showGpa: true,
    availability: EMPTY_AVAILABILITY,
    blockedCompanies: [],
    ...overrides,
  };
}
