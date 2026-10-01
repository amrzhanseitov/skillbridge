import type { TalentQuery, TalentSort } from '../../api/types';
import type { FilterOption } from '../../components/ui/filterMenu';
import { TALENT_PAGE_SIZE, TALENT_QUERY_MAX, TALENT_SKILLS_MAX } from '../../lib/limits';

/**
 * Find Talent URL state (`/company/talent?tab=&q=&skills=&verifiedOnly=&minRating=&university=&availableNow=
 * &forProject=&sort=&tag=`), so reload, back/forward and shared links keep the view. Pure functions only.
 */

export type TalentTab = 'search' | 'shortlist' | 'invited';

export interface TalentSearchState {
  readonly q: string;
  /** At most TALENT_SKILLS_MAX; the student needs at least one of them. */
  readonly skills: readonly string[];
  readonly verifiedOnly: boolean;
  readonly minRating: number | null;
  readonly university: string | null;
  readonly availableNow: boolean;
  /** One of the company's projects: its skills become the match target. */
  readonly forProject: string | null;
  readonly sort: TalentSort | null;
}

export type TalentStateKey = keyof TalentSearchState;

const SKILL_MAX_LENGTH = 40;
const UNIVERSITY_MAX_LENGTH = 160;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const EMPTY_TALENT_STATE: TalentSearchState = {
  q: '',
  skills: [],
  verifiedOnly: false,
  minRating: null,
  university: null,
  availableNow: false,
  forProject: null,
  sort: null,
};

export const MIN_RATING_OPTIONS: readonly FilterOption<string>[] = [
  { value: '4.5', label: '4.5+ rating' },
  { value: '4', label: '4.0+ rating' },
  { value: '3.5', label: '3.5+ rating' },
  { value: '3', label: '3.0+ rating' },
];

const SORT_LABELS: Record<TalentSort, string> = {
  match: 'Best match',
  rating: 'Highest rated',
  verified: 'Most verified skills',
  newest: 'Newest',
};

/** `match` is only offered while there is a target (a project or a skill filter). */
export function sortOptions(hasTarget: boolean): readonly FilterOption<TalentSort>[] {
  const keys: readonly TalentSort[] = hasTarget ? ['match', 'rating', 'verified', 'newest'] : ['rating', 'verified', 'newest'];
  return keys.map((value) => ({ value, label: SORT_LABELS[value] }));
}

const TABS: readonly TalentTab[] = ['search', 'shortlist', 'invited'];

export function parseTab(value: string | null): TalentTab {
  return TABS.find((tab) => tab === value) ?? 'search';
}

function cleanText(value: string | null, maxLength: number): string {
  return (value ?? '').trim().replace(/\s+/g, ' ').slice(0, maxLength).trim();
}

/** "React, figma,, React" → ['React', 'figma'] (unique ignoring case, at most 5, each at most 40 chars). */
export function parseSkills(value: string | null): readonly string[] {
  const seen = new Set<string>();
  return (value ?? '')
    .split(',')
    .map((skill) => cleanText(skill, SKILL_MAX_LENGTH))
    .filter((skill) => {
      const key = skill.toLowerCase();
      if (!skill || seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .slice(0, TALENT_SKILLS_MAX);
}

function parseRating(value: string | null): number | null {
  const rating = Number(value);
  return value && Number.isFinite(rating) && rating >= 1 && rating <= 5 ? rating : null;
}

function parseSort(value: string | null): TalentSort | null {
  return (Object.keys(SORT_LABELS) as TalentSort[]).find((sort) => sort === value) ?? null;
}

/** Reads the search state from URL params; unknown or malformed values are ignored (the API would answer 400). */
export function parseTalentState(params: URLSearchParams): TalentSearchState {
  const forProject = params.get('forProject');
  return {
    q: cleanText(params.get('q'), TALENT_QUERY_MAX),
    skills: parseSkills(params.get('skills')),
    verifiedOnly: params.get('verifiedOnly') === 'true',
    minRating: parseRating(params.get('minRating')),
    university: cleanText(params.get('university'), UNIVERSITY_MAX_LENGTH) || null,
    availableNow: params.get('availableNow') === 'true',
    forProject: forProject && UUID.test(forProject) ? forProject.toLowerCase() : null,
    sort: parseSort(params.get('sort')),
  };
}

const STATE_KEYS: readonly TalentStateKey[] = ['q', 'skills', 'verifiedOnly', 'minRating', 'university', 'availableNow', 'forProject', 'sort'];

function paramValue(state: TalentSearchState, key: TalentStateKey): string {
  const value = state[key];
  if (key === 'skills') return state.skills.join(',');
  if (typeof value === 'boolean') return value ? 'true' : '';
  return value === null ? '' : String(value);
}

/** New URL params with `state` applied; other params (tab, tag, utm_…) are kept. Stable key order. */
export function toTalentParams(state: TalentSearchState, current: URLSearchParams = new URLSearchParams()): URLSearchParams {
  const kept = [...current.entries()].filter(([key]) => !(STATE_KEYS as readonly string[]).includes(key));
  const own = STATE_KEYS.map((key): [string, string] => [key, paramValue(state, key)]).filter(([, value]) => value !== '');
  return new URLSearchParams([...kept, ...own]);
}

export function withChange<K extends TalentStateKey>(state: TalentSearchState, key: K, value: TalentSearchState[K]): TalentSearchState {
  return { ...state, [key]: value };
}

/** A project or a skill filter gives the search a match target (and the "Best match" sort). */
export function hasTarget(state: TalentSearchState): boolean {
  return state.forProject !== null || state.skills.length > 0;
}

export function hasActiveFilters(state: TalentSearchState): boolean {
  return STATE_KEYS.some((key) => key !== 'sort' && paramValue(state, key) !== '');
}

/** The API query (without `page`, which the infinite query adds). */
export function toTalentQuery(state: TalentSearchState): TalentQuery {
  return {
    ...(state.q ? { q: state.q } : {}),
    ...(state.skills.length > 0 ? { skills: state.skills.join(',') } : {}),
    ...(state.verifiedOnly ? { verifiedOnly: true } : {}),
    ...(state.minRating !== null ? { minRating: state.minRating } : {}),
    ...(state.university ? { university: state.university } : {}),
    ...(state.availableNow ? { availableNow: true } : {}),
    ...(state.forProject ? { forProject: state.forProject } : {}),
    ...(state.sort && (state.sort !== 'match' || hasTarget(state)) ? { sort: state.sort } : {}),
    limit: TALENT_PAGE_SIZE,
  };
}
