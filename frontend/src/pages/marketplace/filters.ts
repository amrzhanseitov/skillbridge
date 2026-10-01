import type { DurationFilter, PageMeta, PaidFilter, ProjectListQuery, ProjectSort, WorkFormat } from '../../api/types';

/** Projects per page (the API default). */
export const PAGE_SIZE = 12;
/** API limits (docs/api-contract.md): `q` max 100 chars, skills 1–40 chars. */
export const MAX_QUERY_LENGTH = 100;
export const MAX_SKILL_LENGTH = 40;

/** Marketplace filter state. It lives in the URL (`?q=&skill=&duration=&paid=&format=`). */
export interface MarketplaceFilters {
  /** Trimmed search text, '' when not searching. */
  readonly q: string;
  readonly skill: string | null;
  readonly duration: DurationFilter | null;
  readonly paid: PaidFilter | null;
  readonly format: WorkFormat | null;
}

export type FilterKey = keyof MarketplaceFilters;

export interface FilterOption<T extends string> {
  readonly value: T;
  readonly label: string;
}

export const DURATION_OPTIONS: readonly FilterOption<DurationFilter>[] = [
  { value: 'short', label: '1–3 weeks' },
  { value: 'medium', label: '4–6 weeks' },
  { value: 'long', label: '7+ weeks' },
];

export const PAID_OPTIONS: readonly FilterOption<PaidFilter>[] = [
  { value: 'paid', label: 'Paid' },
  { value: 'unpaid', label: 'Unpaid' },
];

export const FORMAT_OPTIONS: readonly FilterOption<WorkFormat>[] = [
  { value: 'remote', label: 'Remote' },
  { value: 'onsite', label: 'On-site' },
  { value: 'hybrid', label: 'Hybrid' },
];

/** v0.0.2 order of the list (`?sort=deadline`; `newest` is the default and is kept out of the URL). */
export const SORT_OPTIONS: readonly FilterOption<ProjectSort>[] = [
  { value: 'newest', label: 'Newest' },
  { value: 'deadline', label: 'Closing soon' },
];

export const DEFAULT_SORT: ProjectSort = 'newest';
const SORT_PARAM = 'sort';

/** The sort is not a filter: "Clear all" keeps it and it never hides the recommendations. */
export function parseSort(params: URLSearchParams): ProjectSort {
  return pickOption(params.get(SORT_PARAM), SORT_OPTIONS) ?? DEFAULT_SORT;
}

/** New URL params with the sort applied (the default removes the param); every other param is kept. */
export function withSortParam(current: URLSearchParams, sort: ProjectSort): URLSearchParams {
  const kept = [...current.entries()].filter(([key]) => key !== SORT_PARAM);
  return new URLSearchParams(sort === DEFAULT_SORT ? kept : [...kept, [SORT_PARAM, sort]]);
}

export const EMPTY_FILTERS: MarketplaceFilters = { q: '', skill: null, duration: null, paid: null, format: null };

/** Order in which filters are written to the URL, so equal filters always produce the same shareable link. */
const PARAM_KEYS: readonly FilterKey[] = ['q', 'skill', 'duration', 'paid', 'format'];

function cleanText(value: string | null, maxLength: number): string {
  return (value ?? '').trim().slice(0, maxLength).trim();
}

function pickOption<T extends string>(value: string | null, options: readonly FilterOption<T>[]): T | null {
  return options.find((option) => option.value === value)?.value ?? null;
}

/** Reads filters from URL params. Unknown or malformed values are ignored (the API would answer 400). */
export function parseFilters(params: URLSearchParams): MarketplaceFilters {
  return {
    q: cleanText(params.get('q'), MAX_QUERY_LENGTH),
    skill: cleanText(params.get('skill'), MAX_SKILL_LENGTH) || null,
    duration: pickOption(params.get('duration'), DURATION_OPTIONS),
    paid: pickOption(params.get('paid'), PAID_OPTIONS),
    format: pickOption(params.get('format'), FORMAT_OPTIONS),
  };
}

function paramValue(filters: MarketplaceFilters, key: FilterKey): string {
  if (key === 'q') return cleanText(filters.q, MAX_QUERY_LENGTH);
  if (key === 'skill') return cleanText(filters.skill, MAX_SKILL_LENGTH);
  return filters[key] ?? '';
}

/** Returns new URL params with `filters` applied; params that are not filters (e.g. `utm_source`) are kept. */
export function toSearchParams(filters: MarketplaceFilters, current: URLSearchParams = new URLSearchParams()): URLSearchParams {
  const kept = [...current.entries()].filter(([key]) => !(PARAM_KEYS as readonly string[]).includes(key));
  const own = PARAM_KEYS.map((key): [string, string] => [key, paramValue(filters, key)]).filter(([, value]) => value !== '');
  return new URLSearchParams([...kept, ...own]);
}

/** API query for the filters and sort (without `page`, which the infinite query adds). */
export function toListQuery(filters: MarketplaceFilters, sort: ProjectSort = DEFAULT_SORT): ProjectListQuery {
  return {
    ...(filters.q ? { q: filters.q } : {}),
    ...(filters.skill ? { skill: filters.skill } : {}),
    ...(filters.duration ? { duration: filters.duration } : {}),
    ...(filters.paid ? { paid: filters.paid } : {}),
    ...(filters.format ? { format: filters.format } : {}),
    ...(sort === DEFAULT_SORT ? {} : { sort }),
    limit: PAGE_SIZE,
  };
}

export function hasActiveFilters(filters: MarketplaceFilters): boolean {
  return PARAM_KEYS.some((key) => Boolean(filters[key]));
}

export function withFilter<K extends FilterKey>(
  filters: MarketplaceFilters,
  key: K,
  value: MarketplaceFilters[K],
): MarketplaceFilters {
  return { ...filters, [key]: value };
}

/** Label of the selected option; falls back to the raw value (e.g. a skill that is not in the list). */
export function selectedLabel<T extends string>(options: readonly FilterOption<T>[], value: T | null): string | null {
  if (value === null) return null;
  return options.find((option) => option.value === value)?.label ?? value;
}

/** Next page for `useInfiniteQuery`, or undefined once every project has been loaded. */
export function nextPageParam(meta: PageMeta): number | undefined {
  return meta.page * meta.limit < meta.total ? meta.page + 1 : undefined;
}

/** Drops repeated ids (offset paging can repeat an item when new projects are published between pages). */
export function uniqueById<T extends { readonly id: string }>(items: readonly T[]): T[] {
  return items.filter((item, index) => items.findIndex((other) => other.id === item.id) === index);
}
