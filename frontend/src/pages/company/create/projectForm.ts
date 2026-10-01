import type { CreateProjectInput, FieldIssue, WorkFormat } from '../../../api/types';
import { addUniqueItem } from '../../../lib/tagList';
import { formatUsd, todayIso } from '../../../lib/format';

/** Limits from docs/api-contract.md (CreateProjectInput validation). */
export const PROJECT_LIMITS = {
  titleMin: 5,
  titleMax: 140,
  categoryMax: 60,
  descriptionMin: 20,
  descriptionMax: 5000,
  skillsMax: 10,
  skillLengthMax: 40,
  deliverablesMax: 10,
  deliverableLengthMax: 200,
  weeksMin: 1,
  weeksMax: 52,
  locationMax: 80,
  stipendMin: 1,
  stipendMax: 100_000,
} as const;

/** Options offered by the duration dropdown (the API accepts up to 52). */
export const DURATION_OPTIONS: readonly number[] = Array.from({ length: 12 }, (_, index) => index + 1);
export const DEFAULT_DURATION_WEEKS = 4;
export const DEFAULT_DEADLINE_OFFSET_DAYS = 30;

export interface ProjectFormValues {
  readonly title: string;
  readonly category: string;
  readonly description: string;
  readonly skills: readonly string[];
  readonly deliverables: readonly string[];
  readonly durationWeeks: number;
  /** YYYY-MM-DD */
  readonly deadline: string;
  readonly workFormat: WorkFormat;
  readonly location: string;
  readonly isPaid: boolean;
  /** Digits only, e.g. "1200" (rendered as "1,200"). */
  readonly stipend: string;
}

export type ProjectFormField =
  | 'title'
  | 'category'
  | 'description'
  | 'skills'
  | 'durationWeeks'
  | 'deadline'
  | 'workFormat'
  | 'location'
  | 'stipend'
  | 'deliverables';

export type ProjectFormErrors = Partial<Record<ProjectFormField, string>>;

/** Visual order of the fields, used to focus the first invalid one. */
export const PROJECT_FIELD_ORDER: readonly ProjectFormField[] = [
  'title',
  'category',
  'description',
  'skills',
  'durationWeeks',
  'deadline',
  'workFormat',
  'location',
  'stipend',
  'deliverables',
];

// ---------- dates ----------
const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

/** True for a real calendar date in `YYYY-MM-DD` form (rejects e.g. 2026-02-30). */
export function isValidIsoDate(value: string): boolean {
  const match = ISO_DATE.exec(value);
  if (!match) return false;
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

/** Shifts a `YYYY-MM-DD` date by whole days (calendar math in UTC, so DST never shifts it). */
export function addDaysIso(isoDate: string, days: number): string {
  const [year = 1970, month = 1, day = 1] = isoDate.split('-').map(Number);
  const shifted = new Date(Date.UTC(year, month - 1, day + days));
  const mm = String(shifted.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(shifted.getUTCDate()).padStart(2, '0');
  return `${shifted.getUTCFullYear()}-${mm}-${dd}`;
}

/** Earliest selectable deadline: tomorrow. */
export function minDeadline(today: string = todayIso()): string {
  return addDaysIso(today, 1);
}

export function initialProjectForm(today: string = todayIso()): ProjectFormValues {
  return {
    title: '',
    category: '',
    description: '',
    skills: [],
    deliverables: [],
    durationWeeks: DEFAULT_DURATION_WEEKS,
    deadline: addDaysIso(today, DEFAULT_DEADLINE_OFFSET_DAYS),
    workFormat: 'remote',
    location: '',
    isPaid: true,
    stipend: '',
  };
}

// ---------- list inputs (skills, deliverables) ----------
export interface ListRules {
  readonly max: number;
  readonly maxLength: number;
  /** Singular noun for messages, e.g. "skill". */
  readonly noun: string;
  readonly plural: string;
}

export const SKILL_RULES: ListRules = {
  max: PROJECT_LIMITS.skillsMax,
  maxLength: PROJECT_LIMITS.skillLengthMax,
  noun: 'skill',
  plural: 'skills',
};

export const DELIVERABLE_RULES: ListRules = {
  max: PROJECT_LIMITS.deliverablesMax,
  maxLength: PROJECT_LIMITS.deliverableLengthMax,
  noun: 'deliverable',
  plural: 'deliverables',
};

export type ListAddResult =
  | { readonly ok: true; readonly items: readonly string[] }
  | { readonly ok: false; readonly reason: 'too-long' | 'duplicate' | 'limit'; readonly message: string };

export { normalizeEntry } from '../../../lib/tagList';

/**
 * Adds one entry to a list of skills/deliverables: trimmed, unique (case-insensitive), length- and count-limited.
 * An empty entry is a no-op (returns the same array).
 */
export function addListItem(items: readonly string[], raw: string, rules: ListRules): ListAddResult {
  const result = addUniqueItem(items, raw, rules);
  if (result.ok) return result;
  switch (result.reason) {
    case 'empty':
      return { ok: true, items };
    case 'too-long':
      return { ok: false, reason: 'too-long', message: `Each ${rules.noun} can be up to ${rules.maxLength} characters` };
    case 'duplicate':
      return { ok: false, reason: 'duplicate', message: `“${result.existing}” is already on the list` };
    case 'limit':
      return { ok: false, reason: 'limit', message: `You can add up to ${rules.max} ${rules.plural}` };
  }
}

/** Adds every comma-separated part (used when pasting "React, TypeScript"). Invalid parts are skipped. */
export function addListItems(items: readonly string[], parts: readonly string[], rules: ListRules): readonly string[] {
  return parts.reduce<readonly string[]>((list, part) => {
    const result = addListItem(list, part, rules);
    return result.ok ? result.items : list;
  }, items);
}

export function removeListItem(items: readonly string[], index: number): readonly string[] {
  return items.filter((_, position) => position !== index);
}

// ---------- stipend input ----------
/** Keeps digits only, without leading zeros, max 6 digits (100000). */
export function stipendDigits(input: string): string {
  return input.replace(/\D/g, '').replace(/^0+/, '').slice(0, 6);
}

/** "1200" → "1,200" */
export function formatStipendDigits(digits: string): string {
  return digits ? Number(digits).toLocaleString('en-US') : '';
}

// ---------- validation ----------
function lengthError(value: string, min: number, max: number, empty: string, short: string, long: string): string | null {
  const length = value.trim().length;
  if (length === 0 && min > 0) return empty;
  if (length < min) return short;
  if (length > max) return long;
  return null;
}

function deadlineError(deadline: string, today: string): string | null {
  if (!deadline) return 'Pick a submission deadline';
  if (!isValidIsoDate(deadline)) return 'Enter a valid date';
  if (deadline <= today) return 'The deadline must be after today';
  return null;
}

function stipendError(values: ProjectFormValues): string | null {
  if (!values.isPaid) return null;
  if (!values.stipend) return 'Enter the stipend amount';
  const amount = Number(values.stipend);
  if (!Number.isInteger(amount) || amount < PROJECT_LIMITS.stipendMin || amount > PROJECT_LIMITS.stipendMax) {
    return `The stipend must be between ${formatUsd(PROJECT_LIMITS.stipendMin)} and ${formatUsd(PROJECT_LIMITS.stipendMax)}`;
  }
  return null;
}

function listError(items: readonly string[], rules: ListRules, empty: string): string | null {
  if (items.length === 0) return empty;
  if (items.length > rules.max) return `You can add up to ${rules.max} ${rules.plural}`;
  if (items.some((item) => item.length > rules.maxLength)) {
    return `Each ${rules.noun} can be up to ${rules.maxLength} characters`;
  }
  return null;
}

/** Client-side mirror of the server rules; returns only the fields that are invalid. */
export function validateProjectForm(values: ProjectFormValues, today: string = todayIso()): ProjectFormErrors {
  const L = PROJECT_LIMITS;
  const weeksValid = Number.isInteger(values.durationWeeks) && values.durationWeeks >= L.weeksMin && values.durationWeeks <= L.weeksMax;
  const checks: ReadonlyArray<readonly [ProjectFormField, string | null]> = [
    [
      'title',
      lengthError(
        values.title,
        L.titleMin,
        L.titleMax,
        'Enter a project title',
        `The title must be at least ${L.titleMin} characters`,
        `The title can be up to ${L.titleMax} characters`,
      ),
    ],
    ['category', values.category.trim().length > L.categoryMax ? `The category can be up to ${L.categoryMax} characters` : null],
    [
      'description',
      lengthError(
        values.description,
        L.descriptionMin,
        L.descriptionMax,
        'Describe the task for students',
        `Describe the task in at least ${L.descriptionMin} characters`,
        `The description can be up to ${L.descriptionMax.toLocaleString('en-US')} characters`,
      ),
    ],
    ['skills', listError(values.skills, SKILL_RULES, 'Add at least one required skill')],
    ['durationWeeks', weeksValid ? null : `Choose a duration between ${L.weeksMin} and ${L.weeksMax} weeks`],
    ['deadline', deadlineError(values.deadline, today)],
    [
      'location',
      values.workFormat !== 'remote' && values.location.trim().length > L.locationMax
        ? `The location can be up to ${L.locationMax} characters`
        : null,
    ],
    ['stipend', stipendError(values)],
    ['deliverables', listError(values.deliverables, DELIVERABLE_RULES, 'Add at least one expected deliverable')],
  ];
  return Object.fromEntries(checks.filter(([, message]) => message !== null)) as ProjectFormErrors;
}

export function firstInvalidField(errors: ProjectFormErrors): ProjectFormField | undefined {
  return PROJECT_FIELD_ORDER.find((field) => Boolean(errors[field]));
}

/** Builds the API payload (trimmed; location only for on-site/hybrid; stipend only when paid). */
export function toCreateProjectInput(values: ProjectFormValues): CreateProjectInput {
  return {
    title: values.title.trim(),
    category: values.category.trim(),
    description: values.description.trim(),
    skills: values.skills,
    deliverables: values.deliverables,
    durationWeeks: values.durationWeeks,
    deadline: values.deadline,
    workFormat: values.workFormat,
    location: values.workFormat === 'remote' ? '' : values.location.trim(),
    isPaid: values.isPaid,
    stipendUsd: values.isPaid ? Number(values.stipend) : null,
  };
}

const SERVER_FIELDS: Readonly<Record<string, ProjectFormField>> = {
  title: 'title',
  category: 'category',
  description: 'description',
  skills: 'skills',
  deliverables: 'deliverables',
  durationWeeks: 'durationWeeks',
  deadline: 'deadline',
  workFormat: 'workFormat',
  location: 'location',
  stipendUsd: 'stipend',
  isPaid: 'stipend',
};

/** Maps server `FieldIssue`s (e.g. "skills.2", "stipendUsd") onto form fields; first message per field wins. */
export function serverProjectErrors(details: readonly FieldIssue[]): ProjectFormErrors {
  return details.reduce<ProjectFormErrors>((errors, issue) => {
    const field = SERVER_FIELDS[issue.field.split('.')[0] ?? ''];
    return field && !errors[field] ? { ...errors, [field]: issue.message } : errors;
  }, {});
}

export function isProjectFormDirty(values: ProjectFormValues, initial: ProjectFormValues): boolean {
  return JSON.stringify(values) !== JSON.stringify(initial);
}
