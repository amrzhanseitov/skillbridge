import { describe, expect, it } from 'vitest';
import { makeVisibility } from '../../test/fixtures';
import {
  AVAILABLE_FROM_RANGE,
  availableFromBounds,
  availableFromError,
  hoursOptions,
  openToProjectsLabel,
  visibleToLabel,
  withPendingChanges,
} from './visibility';

const TODAY = '2026-09-26';

describe('openToProjectsLabel', () => {
  it('adds the hours and a start date that is still ahead', () => {
    expect(openToProjectsLabel({ weeklyHours: null, availableFrom: null }, TODAY)).toBe('Open to projects');
    expect(openToProjectsLabel({ weeklyHours: 10, availableFrom: null }, TODAY)).toBe('Open to projects · 10 h/week');
    expect(openToProjectsLabel({ weeklyHours: 10, availableFrom: '2026-10-12' }, TODAY)).toBe(
      'Open to projects · 10 h/week · from Oct 12',
    );
    expect(openToProjectsLabel({ weeklyHours: null, availableFrom: TODAY }, TODAY)).toBe('Open to projects');
    expect(openToProjectsLabel({ weeklyHours: 5, availableFrom: '2026-01-01' }, TODAY)).toBe('Open to projects · 5 h/week');
  });
});

describe('visibleToLabel', () => {
  it('names the audience', () => {
    expect(visibleToLabel('public')).toBe('Visible to: Everyone');
    expect(visibleToLabel('private')).toBe('Visible to: Only companies I work with');
  });
});

describe('hoursOptions', () => {
  it('offers 5/10/15/20/30 and keeps a stored value outside them', () => {
    expect(hoursOptions(null)).toEqual([5, 10, 15, 20, 30]);
    expect(hoursOptions(10)).toEqual([5, 10, 15, 20, 30]);
    expect(hoursOptions(12)).toEqual([5, 10, 12, 15, 20, 30]);
    expect(hoursOptions(40)).toEqual([5, 10, 15, 20, 30, 40]);
  });
});

describe('availableFrom', () => {
  it('allows today up to one year ahead', () => {
    expect(availableFromBounds(TODAY)).toEqual({ min: TODAY, max: '2027-09-26' });
  });

  it('validates only new values', () => {
    expect(availableFromError('', '2026-10-01', TODAY)).toBeUndefined();
    expect(availableFromError('2026-01-10', '2026-01-10', TODAY)).toBeUndefined();
    expect(availableFromError('2026-10-01', null, TODAY)).toBeUndefined();
    expect(availableFromError('2027-09-26', null, TODAY)).toBeUndefined();
    expect(availableFromError('2026-09-25', null, TODAY)).toBe(AVAILABLE_FROM_RANGE);
    expect(availableFromError('2027-09-27', null, TODAY)).toBe(AVAILABLE_FROM_RANGE);
    expect(availableFromError('2026-02-30', null, TODAY)).toBe('Enter a valid date');
  });
});

describe('withPendingChanges', () => {
  it('shows the requested values over the stored ones while saving', () => {
    const stored = makeVisibility({ discoverable: true, availability: { weeklyHours: 10, availableFrom: null } });
    expect(withPendingChanges(stored, undefined)).toBe(stored);
    expect(withPendingChanges(stored, { showGpa: false })).toEqual({ ...stored, showGpa: false });
    expect(withPendingChanges(stored, { profileVisibility: 'private' })).toMatchObject({
      profileVisibility: 'private',
      discoverable: false,
    });
    expect(withPendingChanges(stored, { weeklyHours: null }).availability).toEqual({ weeklyHours: null, availableFrom: null });
  });
});
