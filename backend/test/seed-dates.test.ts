import { describe, expect, it } from 'vitest';
import { SEED_TODAY, seedDate, seedOffsetDays, seedShifter } from '../src/db/seed-dates.js';
import { todayIsoDate } from '../src/lib/dates.js';

describe('seed dates', () => {
  it('anchors the demo data on 2026-09-24', () => {
    expect(SEED_TODAY).toBe('2026-09-24');
    expect(seedOffsetDays('2026-09-24')).toBe(0);
    expect(seedOffsetDays('2026-09-26')).toBe(2);
    expect(seedOffsetDays('2027-01-01')).toBe(99);
    expect(seedOffsetDays('2026-09-20')).toBe(-4);
  });

  it('shifts calendar dates by the distance from the anchor to today', () => {
    expect(seedDate('2026-10-15', '2026-09-24')).toBe('2026-10-15');
    expect(seedDate('2026-10-15', '2026-09-26')).toBe('2026-10-17');
    expect(seedDate('2026-12-30', '2026-09-27')).toBe('2027-01-02');
  });

  it('shifts timestamps by whole days and keeps the time of day', () => {
    expect(seedDate('2026-09-22T10:00:00.000Z', '2026-09-24')).toBe('2026-09-22T10:00:00.000Z');
    expect(seedDate('2026-09-22T10:00:00.000Z', '2026-09-26')).toBe('2026-09-24T10:00:00.000Z');
    expect(seedDate('2026-10-31T23:30:00.000Z', '2026-10-24')).toBe('2026-11-30T23:30:00.000Z');
  });

  it('defaults to the real today, so a fresh seed always sits around the current date', () => {
    const shifted = seedDate(SEED_TODAY);
    expect(shifted).toBe(todayIsoDate());
  });

  it('computes the offset once for a whole seed run', () => {
    const shift = seedShifter('2026-09-25');
    expect(shift('2026-10-15')).toBe('2026-10-16');
    expect(shift('2026-09-01T15:00:00.000Z')).toBe('2026-09-02T15:00:00.000Z');
  });

  it('rejects malformed input instead of seeding garbage', () => {
    expect(() => seedDate('2026-10-15', '2026-02-30')).toThrow(/today/i);
    expect(() => seedDate('not a date', '2026-09-24')).toThrow(/seed date/i);
    expect(() => seedShifter('24.09.2026')).toThrow(/today/i);
  });
});
