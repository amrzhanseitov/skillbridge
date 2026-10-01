import { describe, expect, it } from 'vitest';
import { makeMatch, skillMatch } from '../../test/fixtures';
import { fitSentence, fitSummary, fitTone } from './fit';

const match = makeMatch(60, [
  skillMatch('Figma', 'verified', 2, 4.8),
  skillMatch('Mobile UI', 'verified'),
  skillMatch('User Testing', 'self_reported'),
  skillMatch('Interactive Prototyping', 'missing'),
]);

describe('fitSummary', () => {
  it('counts the skills the student has and how many are verified', () => {
    expect(fitSummary(match)).toEqual({ have: 3, total: 4, verified: 2, unverified: 2 });
  });
});

describe('fitSentence', () => {
  it('reads like the spec', () => {
    expect(fitSentence(fitSummary(match))).toBe('You have 3 of 4 skills · 2 verified');
    expect(fitSentence({ have: 1, total: 1, verified: 0, unverified: 0 })).toBe('You have 1 of 1 skill');
    expect(fitSentence({ have: 0, total: 3, verified: 0, unverified: 3 })).toBe("You don't have these skills yet");
  });
});

describe('fitTone', () => {
  it('follows the match label', () => {
    expect(fitTone('strong')).toBe('success');
    expect(fitTone('good')).toBe('info');
    expect(fitTone('partial')).toBe('navy');
  });
});
