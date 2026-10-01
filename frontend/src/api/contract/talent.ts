import type { ApplicationStatus } from './applications.js';
import type { InvitationStatus } from './invitations.js';
import type { TalentSignals } from './matching.js';
import type { StudentSummary } from './students.js';

/** v0.0.2 Find Talent search and the company shortlist (company role only). */

/**
 * `match` is the default when a target exists (forProject or skills), `rating` otherwise.
 * `match` without a target acts as `rating`.
 */
export type TalentSort = 'match' | 'rating' | 'verified' | 'newest';

/** GET /api/company/talent query. Booleans are sent as `true`/`false`. */
export interface TalentQuery {
  /** Name, headline or university; max 100 chars. */
  readonly q?: string;
  /** Comma-separated, max 5 entries of max 40 chars; the student needs at least one of them. */
  readonly skills?: string;
  /** With a target: at least one target skill is verified. Without a target: at least one completed project. */
  readonly verifiedOnly?: boolean;
  /** 1–5; students without reviews are excluded. */
  readonly minRating?: number;
  /** Contains, case-insensitive; max 160 chars. */
  readonly university?: string;
  /** availableFrom is null or not after today. */
  readonly availableNow?: boolean;
  /**
   * Id of one of the caller's projects: its skills become the match target, and students who already have a
   * non-withdrawn application or a pending/accepted invitation for it are hidden.
   */
  readonly forProject?: string;
  readonly sort?: TalentSort;
  /** ≥ 1, default 1. */
  readonly page?: number;
  /** 1–24, default 12. */
  readonly limit?: number;
}

export interface RelatedInvitation {
  readonly id: string;
  readonly projectId: string;
  readonly projectTitle: string;
  /** Derived status ('expired' included). */
  readonly status: InvitationStatus;
}

export interface RelatedApplication {
  readonly id: string;
  readonly projectId: string;
  readonly projectTitle: string;
  readonly status: ApplicationStatus;
  /** Review rating when status is 'completed' ("Completed UI Redesign ★4.9"); null otherwise. */
  readonly rating: number | null;
}

/** The student's history with the calling company. */
export interface TalentRelation {
  /** The latest invitation from the company to this student, any project. */
  readonly invitation: RelatedInvitation | null;
  /** The latest non-withdrawn application of this student to any of the company's projects. */
  readonly application: RelatedApplication | null;
}

export interface TalentCard {
  readonly student: StudentSummary;
  readonly signals: TalentSignals;
  readonly relation: TalentRelation;
}

/** GET /api/company/talent/filters */
export interface TalentFilters {
  /** Self-reported and verified skills among discoverable students, most frequent first, max 40. */
  readonly skills: readonly string[];
  /** Universities of discoverable students, most frequent first, max 30. */
  readonly universities: readonly string[];
}

/** One shortlist row without the card; drives the bookmark toggle and "Your note" everywhere. */
export interface ShortlistMark {
  readonly studentId: string;
  /** Private to the company, 0–2000 chars. */
  readonly note: string;
  /** 0–8 tags, 1–24 chars each, unique case-insensitively. */
  readonly tags: readonly string[];
  readonly updatedAt: string;
}

export interface ShortlistEntry extends TalentCard {
  readonly note: string;
  readonly tags: readonly string[];
  readonly addedAt: string;
  readonly updatedAt: string;
}

/** PUT /api/company/shortlist/:studentId (upsert). Omitted fields keep their value; a new row starts with '' and []. */
export interface ShortlistInput {
  readonly note?: string;
  readonly tags?: readonly string[];
}

/** GET /api/company/shortlist filters (tags for the filter UI are derived on the client). */
export interface ShortlistQuery {
  /** Exact tag, case-insensitive. */
  readonly tag?: string;
  /** Student name contains, case-insensitive; max 100 chars. */
  readonly q?: string;
}
