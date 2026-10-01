import type { Review, Submission } from './applications.js';
import type { CompanySummary } from './companies.js';
import type { Availability } from './matching.js';

/** Student profile, Skill Passport, and the v0.0.2 visibility and discoverability settings. */

/** A student as shown to companies (applicants, Talent, invitations). Never includes email or GPA. */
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
  /** On a 4.0 scale. v0.0.2: null for everyone but the owner when the student hides it (showGpa = false). */
  readonly gpa: number | null;
  readonly skills: readonly string[];
  readonly portfolioUrl: string;
  readonly githubUrl: string;
  /** v0.0.2: opted in to Talent search and invitations ("Open to projects"). */
  readonly discoverable: boolean;
  /** v0.0.2: {null, null} unless the student is discoverable; the owner always gets the stored values. */
  readonly availability: Availability;
}

export type UpdateProfileInput = Partial<Omit<StudentProfile, 'id' | 'avatarUrl' | 'discoverable' | 'availability'>>;

export interface VerifiedSkill {
  readonly name: string;
  readonly projectCount: number;
  /** 1 project → 50, 2 → 75, 3 → 90, +2 per extra project, max 98. */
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
  /** Average review rating rounded to one decimal, null when there are no reviews. */
  readonly averageRating: number | null;
}

export interface ProfileCompletion {
  readonly percent: number;
  /** Human-readable tips for the missing parts, e.g. "Add custom portfolio project link". */
  readonly missing: readonly string[];
}

// ---------- visibility & availability (v0.0.2) ----------
/** `public`: anyone. `private`: only the owner and companies the student works with (see docs, Privacy). */
export type ProfileVisibility = 'public' | 'private';

/** The owner's own settings (GET /api/me/profile `visibility`, PATCH /api/me/visibility). */
export interface StudentVisibility {
  /** Companies can find the student in Talent search and invite them. Never true while private. */
  readonly discoverable: boolean;
  /** First opt-in (ISO), kept as the consent record even after opting out; null = never opted in. */
  readonly discoverableSince: string | null;
  readonly profileVisibility: ProfileVisibility;
  /** false = GPA is hidden from everyone but the owner. */
  readonly showGpa: boolean;
  /** Stored values (not masked). */
  readonly availability: Availability;
  /** Companies this student blocked, most recent first. */
  readonly blockedCompanies: readonly CompanySummary[];
}

/** PATCH /api/me/visibility. Omitted fields keep their current value. */
export interface UpdateVisibilityInput {
  readonly discoverable?: boolean;
  readonly profileVisibility?: ProfileVisibility;
  readonly showGpa?: boolean;
  /** Integer 1–60, or null to clear. */
  readonly weeklyHours?: number | null;
  /** YYYY-MM-DD between today and today + 365, or null (= available now). */
  readonly availableFrom?: string | null;
}

export interface StudentProfilePayload {
  readonly profile: StudentProfile;
  readonly stats: ProfileStats;
  /** Only present for the owner (GET /api/me/profile); null on public profiles. */
  readonly completion: ProfileCompletion | null;
  /** v0.0.2: only present for the owner (GET/PATCH /api/me/profile); null on public profiles. */
  readonly visibility: StudentVisibility | null;
  /** Sorted by projectCount desc, then name. */
  readonly verifiedSkills: readonly VerifiedSkill[];
  /** Newest first. */
  readonly completedProjects: readonly CompletedProjectEvidence[];
}

export type SkillPassport = Omit<StudentProfilePayload, 'completion' | 'visibility'>;
