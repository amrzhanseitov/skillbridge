import { DUE_SOON_DAYS } from './limits';

/** Calendar-date helpers for `YYYY-MM-DD` strings. All math runs in UTC, so DST never shifts a day. */

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;
const DAY_MS = 86_400_000;

function toUtcMs(isoDate: string): number {
  const [year = 1970, month = 1, day = 1] = isoDate.split('-').map(Number);
  return Date.UTC(year, month - 1, day);
}

/** True for a real calendar date in `YYYY-MM-DD` form (no Feb 30, no single-digit months). */
export function isValidIsoDate(value: string): boolean {
  const match = ISO_DATE.exec(value);
  if (!match) return false;
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

/** Shifts a `YYYY-MM-DD` date by whole days. */
export function addDaysIso(isoDate: string, days: number): string {
  const shifted = new Date(toUtcMs(isoDate) + days * DAY_MS);
  const mm = String(shifted.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(shifted.getUTCDate()).padStart(2, '0');
  return `${shifted.getUTCFullYear()}-${mm}-${dd}`;
}

/** Whole days from `from` to `to` (negative when `to` is earlier). */
export function daysBetween(from: string, to: string): number {
  return Math.round((toUtcMs(to) - toUtcMs(from)) / DAY_MS);
}

export type DueTone = 'neutral' | 'warning' | 'danger';

export interface DueStatus {
  /** Days until the due date; 0 on the due day, negative once overdue. */
  readonly days: number;
  /** `warning` within DUE_SOON_DAYS (due day included), `danger` once overdue. */
  readonly tone: DueTone;
  /** "9 days left", "1 day left", "due today", "2 days overdue". */
  readonly remaining: string;
}

function plural(count: number, word: string): string {
  return `${count} ${word}${count === 1 ? '' : 's'}`;
}

/** How close a due date is, relative to `today` (both `YYYY-MM-DD`). */
export function dueStatus(dueDate: string, today: string): DueStatus {
  const days = daysBetween(today, dueDate);
  if (days < 0) return { days, tone: 'danger', remaining: `${plural(-days, 'day')} overdue` };
  const tone: DueTone = days <= DUE_SOON_DAYS ? 'warning' : 'neutral';
  return { days, tone, remaining: days === 0 ? 'due today' : `${plural(days, 'day')} left` };
}
