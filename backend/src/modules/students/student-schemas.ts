import { z } from 'zod';
import { isValidIsoDate } from '../../lib/dates.js';
import { httpUrlOrEmpty, requiredText, skillList, trimmedText } from '../../lib/schemas.js';
import { roundTo } from '../../lib/text.js';

const MIN_YEAR = 1950;
const MAX_YEAR = 2100;
const GPA_RANGE = 'GPA must be between 0 and 4';

function studyYear(label: string) {
  const range = `${label} must be between ${MIN_YEAR} and ${MAX_YEAR}`;
  return z
    .number({ message: `${label} must be a year` })
    .int(`${label} must be a whole year`)
    .min(MIN_YEAR, range)
    .max(MAX_YEAR, range)
    .nullable();
}

/**
 * PATCH /api/me/profile. Every field is optional; `null` clears the nullable ones.
 * Unknown keys (e.g. `id`, `avatarUrl`) are ignored. The start/end year order is checked
 * by the service against the stored values as well.
 */
export const UpdateProfileSchema = z.object({
  fullName: requiredText(1, 120, 'Full name').optional(),
  headline: trimmedText(120, 'Headline').optional(),
  location: trimmedText(120, 'Location').optional(),
  about: trimmedText(2000, 'About').optional(),
  university: trimmedText(160, 'University').optional(),
  degree: trimmedText(160, 'Degree').optional(),
  studyStartYear: studyYear('Start year').optional(),
  studyEndYear: studyYear('End year').optional(),
  gpa: z
    .number({ message: 'GPA must be a number' })
    .min(0, GPA_RANGE)
    .max(4, GPA_RANGE)
    .transform((gpa) => roundTo(gpa, 2))
    .nullable()
    .optional(),
  skills: skillList(0, 20).optional(),
  portfolioUrl: httpUrlOrEmpty(300).optional(),
  githubUrl: httpUrlOrEmpty(300).optional(),
});

export type ProfileChanges = z.infer<typeof UpdateProfileSchema>;

const WEEKLY_HOURS_MIN = 1;
const WEEKLY_HOURS_MAX = 60;
const WEEKLY_HOURS_RANGE = `Hours per week must be between ${WEEKLY_HOURS_MIN} and ${WEEKLY_HOURS_MAX}`;

/**
 * PATCH /api/me/visibility. Every field is optional (omitted = keep); `null` clears the availability fields.
 * Unknown enum values are a 400. The range of `availableFrom` is checked by `applyVisibilityChanges`, because it
 * depends on the stored value (a stored date that has passed may be re-saved).
 */
export const UpdateVisibilitySchema = z.object({
  discoverable: z.boolean({ message: 'Discoverable must be true or false' }).optional(),
  profileVisibility: z
    .enum(['public', 'private'], { message: 'Profile visibility must be public or private' })
    .optional(),
  showGpa: z.boolean({ message: 'Show GPA must be true or false' }).optional(),
  weeklyHours: z
    .number({ message: 'Hours per week must be a number' })
    .int('Hours per week must be a whole number')
    .min(WEEKLY_HOURS_MIN, WEEKLY_HOURS_RANGE)
    .max(WEEKLY_HOURS_MAX, WEEKLY_HOURS_RANGE)
    .nullable()
    .optional(),
  availableFrom: z
    .string({ message: 'Available from must be a date' })
    .refine(isValidIsoDate, 'Available from must be a valid date (YYYY-MM-DD)')
    .nullable()
    .optional(),
});

export type VisibilityChanges = z.infer<typeof UpdateVisibilitySchema>;
