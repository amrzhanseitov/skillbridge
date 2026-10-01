import { addDays, isValidIsoDate, todayIsoDate } from '../lib/dates.js';

/**
 * The demo data is written as if "today" were SEED_TODAY (docs/seed-data.md). At seed time every seed date is
 * moved by (today - SEED_TODAY) days, so a fresh seed (db:reset, e2e, tests) always looks recent: open
 * deadlines stay weeks ahead and seeded invitations never expire.
 */
export const SEED_TODAY = '2026-09-24';

const DAY_MS = 86_400_000;

/** Maps a seed date (`YYYY-MM-DD`) or ISO timestamp to its shifted value. */
export type SeedDateFn = (iso: string) => string;

function assertToday(today: string): void {
  if (!isValidIsoDate(today)) throw new Error(`Invalid seed "today" "${today}" (expected YYYY-MM-DD)`);
}

/** Whole days from SEED_TODAY to `today` (negative before the anchor). */
export function seedOffsetDays(today: string = todayIsoDate()): number {
  assertToday(today);
  return Math.round((Date.parse(`${today}T00:00:00.000Z`) - Date.parse(`${SEED_TODAY}T00:00:00.000Z`)) / DAY_MS);
}

function shiftBy(iso: string, offsetDays: number): string {
  if (isValidIsoDate(iso)) return addDays(iso, offsetDays);
  const ms = Date.parse(iso);
  if (!iso.includes('T') || Number.isNaN(ms)) throw new Error(`Invalid seed date "${iso}"`);
  return new Date(ms + offsetDays * DAY_MS).toISOString();
}

/** A shifter with the offset computed once, so a whole seed run uses one "today". */
export function seedShifter(today: string = todayIsoDate()): SeedDateFn {
  const offset = seedOffsetDays(today);
  return (iso) => shiftBy(iso, offset);
}

/** Shifts one seed date or timestamp (timestamps keep their time of day). */
export function seedDate(iso: string, today: string = todayIsoDate()): string {
  return seedShifter(today)(iso);
}
