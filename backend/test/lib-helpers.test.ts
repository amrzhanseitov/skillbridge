import { describe, expect, it } from 'vitest';
import { addDays, dueDateFor, todayIsoDate } from '../src/lib/dates.js';
import { escapeLike, firstName, truncateText } from '../src/lib/text.js';

describe('dueDateFor', () => {
  it('is the start date plus the project duration in whole weeks', () => {
    expect(dueDateFor('2026-09-26', 1)).toBe('2026-10-03');
    expect(dueDateFor('2026-09-26', 4)).toBe('2026-10-24');
    expect(dueDateFor('2026-12-20', 2)).toBe('2027-01-03');
  });

  it('agrees with addDays and today', () => {
    const today = todayIsoDate();
    expect(dueDateFor(today, 3)).toBe(addDays(today, 21));
  });

  it.each([0, -1, 1.5, Number.NaN])('rejects a duration that is not a positive whole number of weeks (%s)', (weeks) => {
    expect(() => dueDateFor('2026-09-26', weeks)).toThrow(/weeks/);
  });
});

describe('truncateText', () => {
  it('returns short text unchanged after collapsing whitespace', () => {
    expect(truncateText('  Hello\n\n  world  ', 140)).toBe('Hello world');
  });

  it('cuts to at most `max` characters and marks the cut with an ellipsis', () => {
    const cut = truncateText('a'.repeat(200), 140);
    expect(cut).toHaveLength(140);
    expect(cut.endsWith('…')).toBe(true);
  });

  it('never splits an emoji or other surrogate pair', () => {
    const cut = truncateText(`${'x'.repeat(8)}😀😀😀`, 10);
    expect(Array.from(cut)).toHaveLength(10);
    expect(cut).toBe(`${'x'.repeat(8)}😀…`);
  });
});

describe('firstName', () => {
  it.each([
    ['Amir Zhanseitov', 'Amir'],
    ['  Sarah   Chen ', 'Sarah'],
    ['Cher', 'Cher'],
    ['', ''],
  ])('%j → %j', (fullName, expected) => {
    expect(firstName(fullName)).toBe(expected);
  });
});

describe('escapeLike', () => {
  it('escapes LIKE wildcards and the escape character', () => {
    expect(escapeLike('100%_off\\')).toBe('100\\%\\_off\\\\');
  });
});
