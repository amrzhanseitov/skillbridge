import { describe, expect, it } from 'vitest';
import {
  EMPTY_TALENT_STATE,
  hasActiveFilters,
  hasTarget,
  parseSkills,
  parseTab,
  parseTalentState,
  sortOptions,
  toTalentParams,
  toTalentQuery,
  withChange,
} from './talentFilters';

const PROJECT = 'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee';

describe('talent URL state', () => {
  it('parses every filter and ignores malformed values', () => {
    const params = new URLSearchParams(
      `q=+data++viz+&skills=React,+figma,,react&verifiedOnly=true&minRating=4.5&university=MIT&availableNow=true&forProject=${PROJECT.toUpperCase()}&sort=match`,
    );
    expect(parseTalentState(params)).toEqual({
      q: 'data viz',
      skills: ['React', 'figma'],
      verifiedOnly: true,
      minRating: 4.5,
      university: 'MIT',
      availableNow: true,
      forProject: PROJECT,
      sort: 'match',
    });
    const bad = new URLSearchParams('verifiedOnly=yes&minRating=9&forProject=nope&sort=best&availableNow=1');
    expect(parseTalentState(bad)).toEqual(EMPTY_TALENT_STATE);
  });

  it('keeps at most 5 skills of at most 40 characters', () => {
    expect(parseSkills('a,b,c,d,e,f')).toEqual(['a', 'b', 'c', 'd', 'e']);
    expect(parseSkills('x'.repeat(50))).toEqual(['x'.repeat(40)]);
    expect(parseSkills(null)).toEqual([]);
  });

  it('writes the state back in a stable order and keeps unrelated params', () => {
    const state = withChange(withChange(EMPTY_TALENT_STATE, 'skills', ['React', 'Figma']), 'verifiedOnly', true);
    const params = toTalentParams(state, new URLSearchParams('tab=shortlist&q=old&utm=x'));
    expect(params.toString()).toBe('tab=shortlist&utm=x&skills=React%2CFigma&verifiedOnly=true');
    expect(toTalentParams(EMPTY_TALENT_STATE, new URLSearchParams('q=a&sort=newest')).toString()).toBe('');
  });

  it('builds the API query and drops a "match" sort without a target', () => {
    expect(toTalentQuery(EMPTY_TALENT_STATE)).toEqual({ limit: 12 });
    expect(toTalentQuery({ ...EMPTY_TALENT_STATE, sort: 'match' })).toEqual({ limit: 12 });
    const full = { ...EMPTY_TALENT_STATE, q: 'ana', skills: ['React'], minRating: 4, forProject: PROJECT, sort: 'match' as const };
    expect(toTalentQuery(full)).toEqual({ q: 'ana', skills: 'React', minRating: 4, forProject: PROJECT, sort: 'match', limit: 12 });
  });

  it('knows about targets, active filters, tabs and sort options', () => {
    expect(hasTarget(EMPTY_TALENT_STATE)).toBe(false);
    expect(hasTarget({ ...EMPTY_TALENT_STATE, forProject: PROJECT })).toBe(true);
    expect(hasActiveFilters({ ...EMPTY_TALENT_STATE, sort: 'newest' })).toBe(false);
    expect(hasActiveFilters({ ...EMPTY_TALENT_STATE, availableNow: true })).toBe(true);
    expect(parseTab('invited')).toBe('invited');
    expect(parseTab('other')).toBe('search');
    expect(sortOptions(false).map((option) => option.value)).toEqual(['rating', 'verified', 'newest']);
    expect(sortOptions(true)[0]).toEqual({ value: 'match', label: 'Best match' });
  });
});
