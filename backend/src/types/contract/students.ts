import type { Review, Submission } from './applications.js';
import type { CompanySummary } from './companies.js';
import type { Availability } from './matching.js';

/** Mirror of `frontend/src/api/contract/students.ts` (field docs live there). */

export interface StudentSummary {
  readonly id: string;
  readonly fullName: string;
  readonly avatarUrl: string | null;
  readonly headline: string;
  readonly university: string;
  readonly skills: readonly string[];
}

export interface StudentProfile {
  readonly id: string;
  readonly fullName: string;
  readonly avatarUrl: string | null;
  readonly headline: string;
  readonly location: string;
  readonly about: string;
  readonly university: string;
  readonly degree: string;
  readonly studyStartYear: number | null;
  readonly studyEndYear: number | null;
  readonly gpa: number | null;
  readonly skills: readonly string[];
  readonly portfolioUrl: string;
  readonly githubUrl: string;
  readonly discoverable: boolean;
  readonly availability: Availability;
}

export type UpdateProfileInput = Partial<Omit<StudentProfile, 'id' | 'avatarUrl' | 'discoverable' | 'availability'>>;

export interface VerifiedSkill {
  readonly name: string;
  readonly projectCount: number;
  readonly matchPercent: number;
}

export interface CompletedProjectEvidence {
  readonly applicationId: string;
  readonly project: {
    readonly id: string;
    readonly title: string;
    readonly skills: readonly string[];
    readonly durationWeeks: number;
  };
  readonly company: CompanySummary;
  readonly submission: Submission | null;
  readonly review: Review;
  readonly completedAt: string;
}

export interface ProfileStats {
  readonly completedProjects: number;
  readonly verifiedSkills: number;
  readonly averageRating: number | null;
}

export interface ProfileCompletion {
  readonly percent: number;
  readonly missing: readonly string[];
}

export type ProfileVisibility = 'public' | 'private';

export interface StudentVisibility {
  readonly discoverable: boolean;
  readonly discoverableSince: string | null;
  readonly profileVisibility: ProfileVisibility;
  readonly showGpa: boolean;
  readonly availability: Availability;
  readonly blockedCompanies: readonly CompanySummary[];
}

export interface UpdateVisibilityInput {
  readonly discoverable?: boolean;
  readonly profileVisibility?: ProfileVisibility;
  readonly showGpa?: boolean;
  readonly weeklyHours?: number | null;
  readonly availableFrom?: string | null;
}

export interface StudentProfilePayload {
  readonly profile: StudentProfile;
  readonly stats: ProfileStats;
  readonly completion: ProfileCompletion | null;
  readonly visibility: StudentVisibility | null;
  readonly verifiedSkills: readonly VerifiedSkill[];
  readonly completedProjects: readonly CompletedProjectEvidence[];
}

export type SkillPassport = Omit<StudentProfilePayload, 'completion' | 'visibility'>;
