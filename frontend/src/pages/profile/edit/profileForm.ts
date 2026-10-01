import { isApiError } from '../../../api/client';
import { isHttpUrl } from '../../../lib/url';
import type { StudentProfile, UpdateProfileInput } from '../../../api/types';

/** Limits from docs/api-contract.md (`UpdateProfileInput` validation). */
export const LIMITS = {
  fullName: 120,
  headline: 120,
  location: 120,
  about: 2000,
  university: 160,
  degree: 160,
  minYear: 1950,
  maxYear: 2100,
  maxGpa: 4,
  skills: 20,
  skillLength: 40,
  url: 300,
} as const;

/** Form state: numbers are kept as the raw text the user typed and parsed on submit. */
export interface ProfileFormValues {
  readonly fullName: string;
  readonly headline: string;
  readonly location: string;
  readonly about: string;
  readonly university: string;
  readonly degree: string;
  readonly studyStartYear: string;
  readonly studyEndYear: string;
  readonly gpa: string;
  readonly skills: readonly string[];
  readonly portfolioUrl: string;
  readonly githubUrl: string;
}

export type ProfileField = keyof ProfileFormValues;
export type ProfileFormErrors = Partial<Record<ProfileField, string>>;

/** Visual order of the fields: used to focus the first invalid one. */
export const FIELD_ORDER: readonly ProfileField[] = [
  'fullName',
  'headline',
  'location',
  'about',
  'university',
  'degree',
  'studyStartYear',
  'studyEndYear',
  'gpa',
  'skills',
  'portfolioUrl',
  'githubUrl',
];

export function toFormValues(profile: StudentProfile): ProfileFormValues {
  return {
    fullName: profile.fullName,
    headline: profile.headline,
    location: profile.location,
    about: profile.about,
    university: profile.university,
    degree: profile.degree,
    studyStartYear: profile.studyStartYear === null ? '' : String(profile.studyStartYear),
    studyEndYear: profile.studyEndYear === null ? '' : String(profile.studyEndYear),
    gpa: profile.gpa === null ? '' : String(profile.gpa),
    skills: [...profile.skills],
    portfolioUrl: profile.portfolioUrl,
    githubUrl: profile.githubUrl,
  };
}

/** "github.com/amir" → "https://github.com/amir" (only for scheme-less values that look like a domain). */
export function normalizeUrlInput(value: string): string {
  const trimmed = value.trim();
  if (!trimmed || /^[a-z][a-z\d+.-]*:/i.test(trimmed) || /\s/.test(trimmed)) return trimmed;
  return /^[^/]+\.[a-z]{2,}(\/|$)/i.test(trimmed) ? `https://${trimmed}` : trimmed;
}

function parseYear(raw: string): number | null {
  const value = raw.trim();
  return value === '' ? null : Number(value);
}

function parseGpa(raw: string): number | null {
  const value = raw.trim().replace(',', '.');
  return value === '' ? null : Math.round(Number(value) * 100) / 100;
}

function lengthError(value: string, max: number, label: string): string | undefined {
  return value.trim().length > max ? `${label} must be at most ${max.toLocaleString('en-US')} characters` : undefined;
}

function yearError(raw: string, label: string): string | undefined {
  const value = raw.trim();
  if (value === '') return undefined;
  if (!/^\d{4}$/.test(value)) return `${label} must be a 4-digit year`;
  const year = Number(value);
  if (year < LIMITS.minYear || year > LIMITS.maxYear) {
    return `${label} must be between ${LIMITS.minYear} and ${LIMITS.maxYear}`;
  }
  return undefined;
}

function gpaError(raw: string): string | undefined {
  const value = raw.trim().replace(',', '.');
  if (value === '') return undefined;
  if (!/^(\d+(\.\d*)?|\.\d+)$/.test(value)) return 'GPA must be a number, e.g. 3.7';
  const gpa = Number(value);
  if (gpa < 0 || gpa > LIMITS.maxGpa) return 'GPA must be between 0 and 4';
  if (!/^\d*(\.\d{0,2})?$/.test(value)) return 'Use at most two decimals, e.g. 3.75';
  return undefined;
}

function urlError(raw: string): string | undefined {
  const value = raw.trim();
  if (value === '') return undefined;
  if (value.length > LIMITS.url) return `Links must be at most ${LIMITS.url} characters`;
  return isHttpUrl(value) ? undefined : 'Enter a full link starting with http:// or https://';
}

function skillsError(skills: readonly string[]): string | undefined {
  if (skills.length > LIMITS.skills) return `You can add up to ${LIMITS.skills} skills`;
  if (skills.some((skill) => skill.trim().length === 0 || skill.trim().length > LIMITS.skillLength)) {
    return `Skill names must be 1–${LIMITS.skillLength} characters`;
  }
  const unique = new Set(skills.map((skill) => skill.trim().toLowerCase()));
  return unique.size === skills.length ? undefined : 'Each skill can only be added once';
}

function yearOrderError(values: ProfileFormValues, errors: ProfileFormErrors): string | undefined {
  if (errors.studyStartYear || errors.studyEndYear) return undefined;
  const start = parseYear(values.studyStartYear);
  const end = parseYear(values.studyEndYear);
  return start !== null && end !== null && end < start ? "End year can't be before the start year" : undefined;
}

/** Client-side mirror of the API validation. Returns only the fields that have a problem. */
export function validateProfileForm(values: ProfileFormValues): ProfileFormErrors {
  const fullName = values.fullName.trim();
  const candidates: ProfileFormErrors = {
    fullName: fullName ? lengthError(fullName, LIMITS.fullName, 'Full name') : 'Enter your full name',
    headline: lengthError(values.headline, LIMITS.headline, 'Headline'),
    location: lengthError(values.location, LIMITS.location, 'Location'),
    about: lengthError(values.about, LIMITS.about, 'About'),
    university: lengthError(values.university, LIMITS.university, 'University'),
    degree: lengthError(values.degree, LIMITS.degree, 'Degree'),
    studyStartYear: yearError(values.studyStartYear, 'Start year'),
    studyEndYear: yearError(values.studyEndYear, 'End year'),
    gpa: gpaError(values.gpa),
    skills: skillsError(values.skills),
    portfolioUrl: urlError(values.portfolioUrl),
    githubUrl: urlError(values.githubUrl),
  };
  const withOrder: ProfileFormErrors = {
    ...candidates,
    studyEndYear: candidates.studyEndYear ?? yearOrderError(values, candidates),
  };
  return Object.fromEntries(
    Object.entries(withOrder).filter((entry): entry is [ProfileField, string] => typeof entry[1] === 'string'),
  ) as ProfileFormErrors;
}

export function hasErrors(errors: ProfileFormErrors): boolean {
  return Object.keys(errors).length > 0;
}

export function firstErrorField(errors: ProfileFormErrors): ProfileField | undefined {
  return FIELD_ORDER.find((field) => errors[field]);
}

/** Full PATCH body (every editable field, trimmed; blank numbers become null). */
export function toUpdateInput(values: ProfileFormValues): UpdateProfileInput {
  return {
    fullName: values.fullName.trim(),
    headline: values.headline.trim(),
    location: values.location.trim(),
    about: values.about.trim(),
    university: values.university.trim(),
    degree: values.degree.trim(),
    studyStartYear: parseYear(values.studyStartYear),
    studyEndYear: parseYear(values.studyEndYear),
    gpa: parseGpa(values.gpa),
    skills: values.skills.map((skill) => skill.trim()),
    portfolioUrl: values.portfolioUrl.trim(),
    githubUrl: values.githubUrl.trim(),
  };
}

function isProfileField(value: string): value is ProfileField {
  return (FIELD_ORDER as readonly string[]).includes(value);
}

/** Maps API `details` (e.g. `skills.3`, `githubUrl`) onto form fields. */
export function serverFieldErrors(error: unknown): ProfileFormErrors {
  if (!isApiError(error)) return {};
  return error.details.reduce<ProfileFormErrors>((acc, issue) => {
    const field = issue.field.split('.')[0] ?? '';
    return isProfileField(field) && !acc[field] ? { ...acc, [field]: issue.message } : acc;
  }, {});
}

/** Returns a copy of `errors` without `field`. */
export function withoutError(errors: ProfileFormErrors, field: ProfileField): ProfileFormErrors {
  if (!errors[field]) return errors;
  return Object.fromEntries(Object.entries(errors).filter(([key]) => key !== field)) as ProfileFormErrors;
}
