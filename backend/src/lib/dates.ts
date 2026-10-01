const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

function pad(value: number): string {
  return String(value).padStart(2, '0');
}

/** The server's local calendar date as `YYYY-MM-DD` (deadlines are local calendar dates). */
export function todayIsoDate(now: Date = new Date()): string {
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

/** True for a real calendar date in `YYYY-MM-DD` form (rejects e.g. 2026-02-30). */
export function isValidIsoDate(value: string): boolean {
  const match = ISO_DATE.exec(value);
  if (!match) return false;
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

/** Shifts a `YYYY-MM-DD` date by whole days. */
export function addDays(isoDate: string, days: number): string {
  const [year, month, day] = isoDate.split('-').map(Number);
  const shifted = new Date(Date.UTC(year ?? 0, (month ?? 1) - 1, (day ?? 1) + days));
  return `${shifted.getUTCFullYear()}-${pad(shifted.getUTCMonth() + 1)}-${pad(shifted.getUTCDate())}`;
}

const DAYS_PER_WEEK = 7;

/** The due date of work accepted on `startDate`: start + 7 × durationWeeks (a project lasts 1–52 whole weeks). */
export function dueDateFor(startDate: string, durationWeeks: number): string {
  if (!Number.isInteger(durationWeeks) || durationWeeks < 1) {
    throw new Error(`durationWeeks must be a positive whole number of weeks, got ${durationWeeks}`);
  }
  return addDays(startDate, durationWeeks * DAYS_PER_WEEK);
}
