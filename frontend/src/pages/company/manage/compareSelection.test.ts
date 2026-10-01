import { describe, expect, it } from 'vitest';
import { COMPARE_MAX } from '../../../lib/limits';
import { applicant } from '../testFixtures';
import { emptySelection, isComparable, selectedApplicants, toggleCompare } from './compareSelection';

const ids = ['a1', 'a2', 'a3', 'a4', 'a5'];
const everyone = new Set(ids);

describe('isComparable', () => {
  it('allows new applications and work in progress only', () => {
    expect(isComparable({ status: 'applied' })).toBe(true);
    expect(isComparable({ status: 'in_progress' })).toBe(true);
    for (const status of ['submitted', 'completed', 'declined', 'withdrawn'] as const) {
      expect(isComparable({ status })).toBe(false);
    }
  });
});

describe('toggleCompare', () => {
  it('adds and removes ids without touching the previous selection', () => {
    const empty = emptySelection('project-1');
    const one = toggleCompare(empty, { id: 'a1', name: 'Alex Kim', selected: true }, everyone);
    expect(one.ids).toEqual(['a1']);
    expect(empty.ids).toEqual([]);
    const none = toggleCompare(one, { id: 'a1', name: 'Alex Kim', selected: false }, everyone);
    expect(none.ids).toEqual([]);
    expect(one.ids).toEqual(['a1']);
  });

  it(`stops at ${COMPARE_MAX} with a friendly hint, which clears on the next change`, () => {
    const full = ids.slice(0, COMPARE_MAX).reduce(
      (selection, id) => toggleCompare(selection, { id, name: id, selected: true }, everyone),
      emptySelection('project-1'),
    );
    expect(full.ids).toEqual(['a1', 'a2', 'a3', 'a4']);
    const refused = toggleCompare(full, { id: 'a5', name: 'Eve Stone', selected: true }, everyone);
    expect(refused.ids).toEqual(['a1', 'a2', 'a3', 'a4']);
    expect(refused.hint).toBe('You can compare up to 4 applicants at a time. Unselect one to add Eve.');
    const freed = toggleCompare(refused, { id: 'a2', name: 'a2', selected: false }, everyone);
    expect(freed.ids).toEqual(['a1', 'a3', 'a4']);
    expect(freed.hint).toBeNull();
  });

  it('does not count applicants that left the comparable groups (e.g. declined) against the cap', () => {
    const full = { ...emptySelection('project-1'), ids: ['a1', 'a2', 'a3', 'a4'] };
    const next = toggleCompare(full, { id: 'a5', name: 'Eve', selected: true }, new Set(['a1', 'a3', 'a4', 'a5']));
    expect(next.ids).toEqual(['a1', 'a3', 'a4', 'a5']);
    expect(next.hint).toBeNull();
  });
});

describe('selectedApplicants', () => {
  it('keeps the selection order and drops applicants that are no longer comparable', () => {
    const applicants = [
      applicant({ id: 'a1' }),
      applicant({ id: 'a2', status: 'in_progress' }),
      applicant({ id: 'a3', status: 'declined' }),
    ];
    expect(selectedApplicants(applicants, ['a2', 'a3', 'a1', 'missing']).map((item) => item.id)).toEqual(['a2', 'a1']);
  });
});
