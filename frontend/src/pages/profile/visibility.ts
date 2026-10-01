import type { Availability, ProfileVisibility, StudentVisibility, UpdateVisibilityInput } from '../../api/types';
import { addDaysIso, isValidIsoDate } from '../../lib/dates';
import { formatShortDate } from '../../lib/format';
import { AVAILABLE_FROM_MAX_DAYS, WEEKLY_HOURS_OPTIONS } from '../../lib/limits';

/** Pure helpers for the student's visibility and availability (Edit profile, profile and passport headers). */

export const PROFILE_NOT_AVAILABLE = 'Profile not available';
/** A private profile and an unknown id answer the same 404, so the copy never tells them apart. */
export const PROFILE_NOT_AVAILABLE_HINT = 'This profile is private, has been removed, or the link is incorrect.';

export interface VisibilityOption {
  readonly value: ProfileVisibility;
  readonly title: string;
  readonly description: string;
}

export const VISIBILITY_OPTIONS: readonly VisibilityOption[] = [
  {
    value: 'public',
    title: 'Everyone',
    description: 'Anyone with the link can see your profile and Skill Passport. Shared links keep working.',
  },
  {
    value: 'private',
    title: 'Only companies I work with',
    description: "Only you and companies you've applied to can see your profile. Shared links show \"Profile not available\".",
  },
];

/** "Visible to: Everyone" / "Visible to: Only companies I work with". */
export function visibleToLabel(visibility: ProfileVisibility): string {
  const option = VISIBILITY_OPTIONS.find((item) => item.value === visibility);
  return `Visible to: ${option?.title ?? 'Everyone'}`;
}

/** "Open to projects · 10 h/week", plus "· from Oct 12" while the start date is still ahead. */
export function openToProjectsLabel(availability: Availability, today: string): string {
  const parts = ['Open to projects'];
  if (availability.weeklyHours !== null) parts.push(`${availability.weeklyHours} h/week`);
  if (availability.availableFrom !== null && availability.availableFrom > today) {
    parts.push(`from ${formatShortDate(availability.availableFrom)}`);
  }
  return parts.join(' · ');
}

/** The "Hours per week" choices; a stored value outside them (set elsewhere) stays selectable. */
export function hoursOptions(current: number | null): readonly number[] {
  if (current === null || WEEKLY_HOURS_OPTIONS.includes(current)) return WEEKLY_HOURS_OPTIONS;
  return [...WEEKLY_HOURS_OPTIONS, current].sort((a, b) => a - b);
}

export interface DateBounds {
  readonly min: string;
  readonly max: string;
}

/** "Available from": today up to one year ahead (the API range). */
export function availableFromBounds(today: string): DateBounds {
  return { min: today, max: addDaysIso(today, AVAILABLE_FROM_MAX_DAYS) };
}

export const AVAILABLE_FROM_RANGE = 'Choose a date between today and one year from now';

/**
 * Client-side check of "Available from", mirroring the API: empty clears it; the stored value may be re-saved even
 * after it has passed; anything else must be a real date within the bounds.
 */
export function availableFromError(value: string, stored: string | null, today: string): string | undefined {
  if (value === '' || value === stored) return undefined;
  if (!isValidIsoDate(value)) return 'Enter a valid date';
  const { min, max } = availableFromBounds(today);
  return value < min || value > max ? AVAILABLE_FROM_RANGE : undefined;
}

/**
 * The settings as the controls should show them while a save is in flight: the requested values on top of the
 * stored ones (making the profile private also shows discovery off). Once the save settles the stored values win,
 * so a failed save reverts on its own.
 */
export function withPendingChanges(stored: StudentVisibility, pending: UpdateVisibilityInput | undefined): StudentVisibility {
  if (!pending) return stored;
  const profileVisibility = pending.profileVisibility ?? stored.profileVisibility;
  return {
    ...stored,
    profileVisibility,
    discoverable: profileVisibility === 'private' ? false : (pending.discoverable ?? stored.discoverable),
    showGpa: pending.showGpa ?? stored.showGpa,
    availability: {
      weeklyHours: pending.weeklyHours === undefined ? stored.availability.weeklyHours : pending.weeklyHours,
      availableFrom: pending.availableFrom === undefined ? stored.availability.availableFrom : pending.availableFrom,
    },
  };
}
