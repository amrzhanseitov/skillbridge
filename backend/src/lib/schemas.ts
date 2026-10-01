import { z } from 'zod';
import { hasCaseInsensitiveDuplicates, isHttpUrl } from './text.js';

/** Reusable zod building blocks for request validation. */

export function trimmedText(max: number, label: string): z.ZodString {
  return z.string().trim().max(max, `${label} must be at most ${max} characters`);
}

export function requiredText(min: number, max: number, label: string): z.ZodString {
  const tooShort = min === 1 ? `${label} is required` : `${label} must be at least ${min} characters`;
  return z
    .string({ message: `${label} is required` })
    .trim()
    .min(min, tooShort)
    .max(max, `${label} must be at most ${max} characters`);
}

const SKILL_MAX = 40;

export function skillList(min: number, max: number, label = 'Skills'): z.ZodArray<z.ZodString> {
  const skill = z
    .string()
    .trim()
    .min(1, 'Skill names cannot be empty')
    .max(SKILL_MAX, `Skill names must be at most ${SKILL_MAX} characters`);
  const tooFew = min === 1 ? `Add at least one skill` : `Add at least ${min} skills`;
  return z
    .array(skill)
    .min(min, tooFew)
    .max(max, `${label} can have at most ${max} entries`)
    .refine((skills) => !hasCaseInsensitiveDuplicates(skills), `${label} must be unique`);
}

const INVALID_URL = 'Enter a valid http(s) URL';

export function httpUrl(max: number): z.ZodString {
  return z
    .string({ message: 'A link is required' })
    .trim()
    .max(max, `Links must be at most ${max} characters`)
    .refine(isHttpUrl, INVALID_URL);
}

/** An http(s) URL or an empty string (used to clear optional links). */
export function httpUrlOrEmpty(max: number): z.ZodString {
  return z
    .string()
    .trim()
    .max(max, `Links must be at most ${max} characters`)
    .refine((value) => value === '' || isHttpUrl(value), INVALID_URL);
}

/** Query-string values: blank strings mean "not set". */
export function blankToUndefined(value: unknown): unknown {
  return typeof value === 'string' && value.trim() === '' ? undefined : value;
}
