import type { ApplicationStatus } from './applications.js';
import type { InvitationStatus } from './invitations.js';
import type { TalentSignals } from './matching.js';
import type { StudentSummary } from './students.js';

/** Mirror of `frontend/src/api/contract/talent.ts` (field docs live there). */

export type TalentSort = 'match' | 'rating' | 'verified' | 'newest';

export interface TalentQuery {
  readonly q?: string;
  readonly skills?: string;
  readonly verifiedOnly?: boolean;
  readonly minRating?: number;
  readonly university?: string;
  readonly availableNow?: boolean;
  readonly forProject?: string;
  readonly sort?: TalentSort;
  readonly page?: number;
  readonly limit?: number;
}

export interface RelatedInvitation {
  readonly id: string;
  readonly projectId: string;
  readonly projectTitle: string;
  readonly status: InvitationStatus;
}

export interface RelatedApplication {
  readonly id: string;
  readonly projectId: string;
  readonly projectTitle: string;
  readonly status: ApplicationStatus;
  readonly rating: number | null;
}

export interface TalentRelation {
  readonly invitation: RelatedInvitation | null;
  readonly application: RelatedApplication | null;
}

export interface TalentCard {
  readonly student: StudentSummary;
  readonly signals: TalentSignals;
  readonly relation: TalentRelation;
}

export interface TalentFilters {
  readonly skills: readonly string[];
  readonly universities: readonly string[];
}

export interface ShortlistMark {
  readonly studentId: string;
  readonly note: string;
  readonly tags: readonly string[];
  readonly updatedAt: string;
}

export interface ShortlistEntry extends TalentCard {
  readonly note: string;
  readonly tags: readonly string[];
  readonly addedAt: string;
  readonly updatedAt: string;
}

export interface ShortlistInput {
  readonly note?: string;
  readonly tags?: readonly string[];
}

export interface ShortlistQuery {
  readonly tag?: string;
  readonly q?: string;
}
