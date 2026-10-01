import { describe, expect, it } from 'vitest';
import {
  EMPTY_FILTERS,
  DURATION_OPTIONS,
  hasActiveFilters,
  nextPageParam,
  parseFilters,
  selectedLabel,
  parseSort,
  toListQuery,
  withSortParam,
  toSearchParams,
  uniqueById,
  withFilter,
  type MarketplaceFilters,
} from './filters';

const params = (query: string) => new URLSearchParams(query);

describe('parseFilters', () => {
  it('returns empty filters for an empty URL', () => {
    expect(parseFilters(params(''))).toEqual(EMPTY_FILTERS);
  });

  it('reads every supported param', () => {
    expect(parseFilters(params('q=react&skill=Figma&duration=medium&paid=unpaid&format=hybrid'))).toEqual({
      q: 'react',
      skill: 'Figma',
      duration: 'medium',
      paid: 'unpaid',
      format: 'hybrid',
    });
  });

  it('trims text values and treats blank ones as absent', () => {
    expect(parseFilters(params('q=%20%20ui%20design%20&skill=%20%20'))).toEqual({ ...EMPTY_FILTERS, q: 'ui design' });
  });

  it('ignores values the API would reject', () => {
    expect(parseFilters(params('duration=forever&paid=yes&format=REMOTE&page=3'))).toEqual(EMPTY_FILTERS);
  });

  it('caps the search text at 100 characters and skills at 40', () => {
    const filters = parseFilters(params(`q=${'a'.repeat(150)}&skill=${'b'.repeat(60)}`));
    expect(filters.q).toHaveLength(100);
    expect(filters.skill).toHaveLength(40);
  });
});

describe('toSearchParams', () => {
  it('writes only active filters, in a stable order', () => {
    const filters: MarketplaceFilters = { q: 'api', skill: null, duration: 'long', paid: 'paid', format: null };
    expect(toSearchParams(filters).toString()).toBe('q=api&duration=long&paid=paid');
  });

  it('keeps params that are not filters and replaces the old filter values', () => {
    const next = toSearchParams({ ...EMPTY_FILTERS, format: 'remote' }, params('utm_source=mail&q=old&paid=paid'));
    expect(next.toString()).toBe('utm_source=mail&format=remote');
  });

  it('does not mutate the current params', () => {
    const current = params('q=old');
    toSearchParams(EMPTY_FILTERS, current);
    expect(current.toString()).toBe('q=old');
  });

  it('round-trips with parseFilters', () => {
    const filters: MarketplaceFilters = { q: 'data viz', skill: 'D3.js', duration: 'short', paid: 'unpaid', format: 'onsite' };
    expect(parseFilters(toSearchParams(filters))).toEqual(filters);
  });

  it('normalises untrimmed search text', () => {
    expect(toSearchParams({ ...EMPTY_FILTERS, q: '   ' }).toString()).toBe('');
    expect(toSearchParams({ ...EMPTY_FILTERS, q: '  seo ' }).toString()).toBe('q=seo');
  });
});

describe('toListQuery', () => {
  it('maps filters to the API query with the page size', () => {
    expect(toListQuery({ q: 'react', skill: 'React', duration: 'medium', paid: 'paid', format: 'remote' })).toEqual({
      q: 'react',
      skill: 'React',
      duration: 'medium',
      paid: 'paid',
      format: 'remote',
      limit: 12,
    });
  });

  it('omits inactive filters', () => {
    expect(toListQuery(EMPTY_FILTERS)).toEqual({ limit: 12 });
  });
});

describe('filter helpers', () => {
  it('detects active filters', () => {
    expect(hasActiveFilters(EMPTY_FILTERS)).toBe(false);
    expect(hasActiveFilters({ ...EMPTY_FILTERS, q: 'x' })).toBe(true);
    expect(hasActiveFilters({ ...EMPTY_FILTERS, format: 'hybrid' })).toBe(true);
  });

  it('sets one filter without touching the original object', () => {
    const next = withFilter(EMPTY_FILTERS, 'paid', 'paid');
    expect(next).toEqual({ ...EMPTY_FILTERS, paid: 'paid' });
    expect(EMPTY_FILTERS.paid).toBeNull();
  });

  it('labels the selected option and falls back to the raw value', () => {
    expect(selectedLabel(DURATION_OPTIONS, 'long')).toBe('7+ weeks');
    expect(selectedLabel(DURATION_OPTIONS, null)).toBeNull();
    expect(selectedLabel([], 'Rust')).toBe('Rust');
  });

  it('computes the next page from the response meta', () => {
    expect(nextPageParam({ total: 30, page: 1, limit: 12 })).toBe(2);
    expect(nextPageParam({ total: 30, page: 3, limit: 12 })).toBeUndefined();
    expect(nextPageParam({ total: 24, page: 2, limit: 12 })).toBeUndefined();
    expect(nextPageParam({ total: 0, page: 1, limit: 0 })).toBeUndefined();
  });

  it('removes duplicate ids and keeps the first occurrence', () => {
    expect(uniqueById([{ id: 'a', n: 1 }, { id: 'b', n: 2 }, { id: 'a', n: 3 }])).toEqual([
      { id: 'a', n: 1 },
      { id: 'b', n: 2 },
    ]);
  });
});

describe('sort', () => {
  it('reads newest by default and ignores unknown values (including the cut "match")', () => {
    expect(parseSort(new URLSearchParams(''))).toBe('newest');
    expect(parseSort(new URLSearchParams('sort=deadline'))).toBe('deadline');
    expect(parseSort(new URLSearchParams('sort=match'))).toBe('newest');
  });

  it('keeps the default out of the URL and every other param in it', () => {
    expect(withSortParam(new URLSearchParams('q=react&sort=deadline'), 'newest').toString()).toBe('q=react');
    expect(withSortParam(new URLSearchParams('q=react'), 'deadline').toString()).toBe('q=react&sort=deadline');
  });

  it('adds only a non-default sort to the API query', () => {
    expect(toListQuery(EMPTY_FILTERS, 'deadline')).toEqual({ sort: 'deadline', limit: 12 });
    expect(toListQuery(EMPTY_FILTERS, 'newest')).toEqual({ limit: 12 });
  });
});
