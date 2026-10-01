import { addDays } from '../../lib/dates.js';
import { type AppError, validationError } from '../../lib/errors.js';
import type { Availability, ProfileVisibility, UpdateVisibilityInput } from '../../types/api.js';

/**
 * Pure rules of PATCH /api/me/visibility (docs/api-contract.md, Students): discoverable and private never combine,
 * making the profile private turns discovery off, and `availableFrom` is range-checked only when it changes.
 */

/** A student's stored privacy settings (StudentVisibility without the blocked companies). */
export interface VisibilitySettings {
  readonly discoverable: boolean;
  /** First opt-in (ISO); set by the database on the first opt-in and never cleared. */
  readonly discoverableSince: string | null;
  readonly profileVisibility: ProfileVisibility;
  readonly showGpa: boolean;
  readonly availability: Availability;
}

export const PRIVATE_NOT_DISCOVERABLE = "Private profiles can't be discoverable";
/** `availableFrom` may be at most this many days ahead. */
export const AVAILABLE_FROM_MAX_DAYS = 365;
export const AVAILABLE_FROM_RANGE = 'Choose a date between today and one year from now';

/** Settings of a student who never changed them: public, not discoverable, GPA shown, availability unset. */
export const DEFAULT_VISIBILITY: VisibilitySettings = Object.freeze({
  discoverable: false,
  discoverableSince: null,
  profileVisibility: 'public',
  showGpa: true,
  availability: Object.freeze({ weeklyHours: null, availableFrom: null }),
});

function fieldError(field: string, message: string): AppError {
  return validationError(`${field}: ${message}`, [{ field, message }]);
}

function nextDiscoverable(current: VisibilitySettings, changes: UpdateVisibilityInput, visibility: ProfileVisibility): boolean {
  if (visibility !== 'private') return changes.discoverable ?? current.discoverable;
  if (changes.discoverable === true) throw fieldError('discoverable', PRIVATE_NOT_DISCOVERABLE);
  return false;
}

/** Validated only when it differs from the stored value, so re-saving a date that has since passed still works. */
function nextAvailableFrom(current: VisibilitySettings, changes: UpdateVisibilityInput, today: string): string | null {
  const requested = changes.availableFrom;
  if (requested === undefined) return current.availability.availableFrom;
  if (requested === null || requested === current.availability.availableFrom) return requested;
  if (requested < today || requested > addDays(today, AVAILABLE_FROM_MAX_DAYS)) {
    throw fieldError('availableFrom', AVAILABLE_FROM_RANGE);
  }
  return requested;
}

/** Applies the fields present in `changes` (already schema-validated) and returns new settings. */
export function applyVisibilityChanges(
  current: VisibilitySettings,
  changes: UpdateVisibilityInput,
  today: string,
): VisibilitySettings {
  const profileVisibility = changes.profileVisibility ?? current.profileVisibility;
  return {
    ...current,
    discoverable: nextDiscoverable(current, changes, profileVisibility),
    profileVisibility,
    showGpa: changes.showGpa ?? current.showGpa,
    availability: {
      weeklyHours: changes.weeklyHours === undefined ? current.availability.weeklyHours : changes.weeklyHours,
      availableFrom: nextAvailableFrom(current, changes, today),
    },
  };
}
