import { describe, expect, it } from 'vitest';
import { addDaysIso, daysBetween, dueStatus, isValidIsoDate } from './dates';

describe('isValidIsoDate', () => {
  it('accepts real calendar dates only', () => {
    expect(isValidIsoDate('2026-10-12')).toBe(true);
    expect(isValidIsoDate('2028-02-29')).toBe(true);
    expect(isValidIsoDate('2026-02-29')).toBe(false);
    expect(isValidIsoDate('2026-13-01')).toBe(false);
    expect(isValidIsoDate('2026-1-01')).toBe(false);
    expect(isValidIsoDate('')).toBe(false);
  });
});

describe('addDaysIso / daysBetween', () => {
  it('shifts calendar dates across months and years', () => {
    expect(addDaysIso('2026-09-26', 14)).toBe('2026-10-10');
    expect(addDaysIso('2026-12-30', 3)).toBe('2027-01-02');
    expect(addDaysIso('2026-03-01', -1)).toBe('2026-02-28');
  });

  it('counts whole days between two dates (negative when the second is earlier)', () => {
    expect(daysBetween('2026-10-03', '2026-10-12')).toBe(9);
    expect(daysBetween('2026-10-12', '2026-10-12')).toBe(0);
    expect(daysBetween('2026-10-12', '2026-10-10')).toBe(-2);
    // Across the DST change in late October (Europe) and early November (US).
    expect(daysBetween('2026-10-20', '2026-11-10')).toBe(21);
  });
});

describe('dueStatus', () => {
  const today = '2026-10-03';

  it('is neutral with days left while more than 3 days remain', () => {
    expect(dueStatus('2026-10-12', today)).toEqual({ days: 9, tone: 'neutral', remaining: '9 days left' });
  });

  it('turns warning within 3 days, including the due day itself', () => {
    expect(dueStatus('2026-10-06', today)).toEqual({ days: 3, tone: 'warning', remaining: '3 days left' });
    expect(dueStatus('2026-10-04', today)).toEqual({ days: 1, tone: 'warning', remaining: '1 day left' });
    expect(dueStatus(today, today)).toEqual({ days: 0, tone: 'warning', remaining: 'due today' });
  });

  it('turns danger once overdue', () => {
    expect(dueStatus('2026-10-02', today)).toEqual({ days: -1, tone: 'danger', remaining: '1 day overdue' });
    expect(dueStatus('2026-09-26', today)).toEqual({ days: -7, tone: 'danger', remaining: '7 days overdue' });
  });
});
