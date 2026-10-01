import { describe, expect, it } from 'vitest';
import { emptySignals, makeMatch, skillMatch } from '../../../test/fixtures';
import { applicant } from '../testFixtures';
import { availabilityLabel, bestFlags, COMPARE_RANKS, skillEvidence, skillRows } from './compareRows';

const alex = applicant({
  id: 'a1',
  student: { ...applicant().student, id: 's1', fullName: 'Alex', skills: ['figma', 'Mobile UI'] },
  signals: emptySignals({
    match: makeMatch(92, [skillMatch('Figma', 'verified', 3, 4.8), skillMatch('Mobile UI', 'self_reported'), skillMatch('User Testing', 'missing')]),
    stats: { completedProjects: 3, verifiedSkills: 2, averageRating: 4.8 },
    availability: { weeklyHours: 10, availableFrom: null },
  }),
});

const bea = applicant({
  id: 'a2',
  student: { ...applicant().student, id: 's2', fullName: 'Bea', skills: ['User Testing'] },
  signals: emptySignals({
    match: makeMatch(40, [skillMatch('Figma', 'verified', 1, 4), skillMatch('Mobile UI', 'missing'), skillMatch('User Testing', 'self_reported')]),
    stats: { completedProjects: 1, verifiedSkills: 1, averageRating: null },
    availability: { weeklyHours: 20, availableFrom: '2099-01-15' },
  }),
});

describe('bestFlags', () => {
  it('marks every column holding the highest value', () => {
    expect(bestFlags([3, 5, 5, 1])).toEqual([false, true, true, false]);
  });

  it('treats null as "no value" and still prefers a real value', () => {
    expect(bestFlags([null, 4.2])).toEqual([false, true]);
  });

  it('marks nothing when there is nothing to prefer: one column, all equal, no values or a best of zero', () => {
    expect(bestFlags([5])).toEqual([false]);
    expect(bestFlags([4, 4])).toEqual([false, false]);
    expect(bestFlags([null, null])).toEqual([false, false]);
    expect(bestFlags([0, 0, null])).toEqual([false, false, false]);
  });
});

describe('skillEvidence', () => {
  it('uses the match breakdown, case-insensitively', () => {
    expect(skillEvidence(alex, 'figma')).toEqual(skillMatch('Figma', 'verified', 3, 4.8));
  });

  it('falls back to the profile skills when there is no breakdown', () => {
    const plain = applicant({ student: { ...alex.student, skills: ['Figma'] }, signals: emptySignals() });
    expect(skillEvidence(plain, 'FIGMA').level).toBe('self_reported');
    expect(skillEvidence(plain, 'User Testing')).toEqual({ skill: 'User Testing', level: 'missing', projectCount: 0, averageRating: null });
  });
});

describe('skillRows', () => {
  it('builds one row per project skill; verified beats self-reported beats missing, more projects win ties', () => {
    const rows = skillRows([alex, bea]);
    expect(rows.map((row) => row.skill)).toEqual(['Figma', 'Mobile UI', 'User Testing']);
    expect(rows.map((row) => row.cells.map((cell) => cell.level))).toEqual([
      ['verified', 'verified'],
      ['self_reported', 'missing'],
      ['missing', 'self_reported'],
    ]);
    expect(rows.map((row) => row.best)).toEqual([
      [true, false],
      [true, false],
      [false, true],
    ]);
  });

  it('returns no rows without applicants', () => {
    expect(skillRows([])).toEqual([]);
  });
});

describe('COMPARE_RANKS', () => {
  it('ranks match, rating, verified projects and weekly hours', () => {
    const pair = [alex, bea];
    expect(pair.map(COMPARE_RANKS.match)).toEqual([92, 40]);
    expect(pair.map(COMPARE_RANKS.rating)).toEqual([4.8, null]);
    expect(pair.map(COMPARE_RANKS.verifiedProjects)).toEqual([3, 1]);
    expect(pair.map(COMPARE_RANKS.availability)).toEqual([10, 20]);
  });
});

describe('availabilityLabel', () => {
  const today = '2026-09-26';

  it('reads hours and when the student can start', () => {
    expect(availabilityLabel({ weeklyHours: 10, availableFrom: null }, today)).toBe('10 h/week · Available now');
    expect(availabilityLabel({ weeklyHours: 20, availableFrom: '2026-10-15' }, today)).toBe('20 h/week · From Oct 15');
    expect(availabilityLabel({ weeklyHours: null, availableFrom: '2026-09-01' }, today)).toBe('Available now');
  });

  it('says so when the student has not shared availability', () => {
    expect(availabilityLabel({ weeklyHours: null, availableFrom: null }, today)).toBe('Not shared');
  });
});
