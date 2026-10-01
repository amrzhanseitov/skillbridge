import type { Availability, InvitationStatus, SkillMatch, TalentRelation, VerifiedSkill } from '../../api/types';
import type { PillTone } from '../../components/ui/Pill';
import { formatShortDate } from '../../lib/format';

/** Wording of the Talent cards (pure, unit-tested). */

/** "Available now · 10 h/week", "From Oct 15 · 20 h/week", or null when nothing is known. */
export function availabilityText(availability: Availability, today: string): string {
  const when = availability.availableFrom && availability.availableFrom > today ? `From ${formatShortDate(availability.availableFrom)}` : 'Available now';
  return availability.weeklyHours ? `${when} · ${availability.weeklyHours} h/week` : when;
}

export function hasAvailability(availability: Availability): boolean {
  return availability.weeklyHours !== null || availability.availableFrom !== null;
}

export interface RelationChip {
  readonly key: string;
  readonly text: string;
  /** Kept visible when `text` is truncated, e.g. "★4.9". */
  readonly suffix?: string;
  readonly tone: PillTone;
  /** Full sentence for the tooltip and screen readers. */
  readonly title: string;
}

const INVITATION_TEXT: Record<InvitationStatus, { readonly text: string; readonly tone: PillTone }> = {
  pending: { text: 'Invited · pending', tone: 'info' },
  accepted: { text: 'Invitation accepted', tone: 'success' },
  declined: { text: 'Declined invitation', tone: 'gray' },
  cancelled: { text: 'Invitation cancelled', tone: 'gray' },
  expired: { text: 'Invitation expired', tone: 'warning' },
};

function applicationChip(application: NonNullable<TalentRelation['application']>): RelationChip {
  const title = application.projectTitle;
  const base = { key: `application-${application.id}`, title: `${application.status.replace('_', ' ')}: ${title}` };
  switch (application.status) {
    case 'completed': {
      const suffix = application.rating === null ? undefined : `★${application.rating.toFixed(1)}`;
      return { ...base, text: `Completed ${title}`, suffix, tone: 'success' };
    }
    case 'in_progress':
      return { ...base, text: `Working on ${title}`, tone: 'info' };
    case 'submitted':
      return { ...base, text: `Submitted ${title}`, tone: 'warning' };
    case 'declined':
      return { ...base, text: `Declined for ${title}`, tone: 'gray' };
    default:
      return { ...base, text: `Applied to ${title}`, tone: 'gray' };
  }
}

/** The student's history with the company: their latest application first, then the latest invitation. */
export function relationChips(relation: TalentRelation): readonly RelationChip[] {
  const chips: RelationChip[] = relation.application ? [applicationChip(relation.application)] : [];
  const invitation = relation.invitation;
  if (!invitation || invitation.projectId === relation.application?.projectId) return chips;
  const { text, tone } = INVITATION_TEXT[invitation.status];
  return [...chips, { key: `invitation-${invitation.id}`, text, tone, title: `${text}: ${invitation.projectTitle}` }];
}

/** Verified passport skills as evidence chips (for cards without a match target). */
export function verifiedAsEvidence(skills: readonly VerifiedSkill[]): readonly SkillMatch[] {
  return skills.map((skill) => ({ skill: skill.name, level: 'verified', projectCount: skill.projectCount, averageRating: null }));
}

export function projectsText(count: number): string {
  return `${count} verified ${count === 1 ? 'project' : 'projects'}`;
}
