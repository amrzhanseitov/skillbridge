import { keepPreviousData, useInfiniteQuery } from '@tanstack/react-query';
import { useCallback, useMemo } from 'react';
import { useSearchParams } from 'react-router';
import { projectsApi } from '../../api/endpoints';
import { qk } from '../../api/queryKeys';
import type { ProjectListQuery, ProjectSort } from '../../api/types';
import {
  EMPTY_FILTERS,
  nextPageParam,
  parseFilters,
  parseSort,
  toSearchParams,
  withFilter,
  withSortParam,
  type FilterKey,
  type MarketplaceFilters,
} from './filters';

export type SetFilter = <K extends FilterKey>(key: K, value: MarketplaceFilters[K]) => void;

export interface MarketplaceFiltersState {
  readonly filters: MarketplaceFilters;
  /** v0.0.2 list order; not a filter ("Clear all" keeps it). */
  readonly sort: ProjectSort;
  readonly setFilter: SetFilter;
  readonly setSort: (sort: ProjectSort) => void;
  readonly clearAll: () => void;
}

/** Filter state backed by URL search params, so reload, back/forward and shared links keep the filters. */
export function useMarketplaceFilters(): MarketplaceFiltersState {
  const [params, setParams] = useSearchParams();
  const filters = useMemo(() => parseFilters(params), [params]);
  const sort = useMemo(() => parseSort(params), [params]);

  const setFilter = useCallback<SetFilter>(
    (key, value) => {
      // The filter bar sits below the hero: keep the scroll position instead of jumping to the top.
      setParams((current) => toSearchParams(withFilter(parseFilters(current), key, value), current), {
        preventScrollReset: true,
      });
    },
    [setParams],
  );

  const setSort = useCallback(
    (next: ProjectSort) => setParams((current) => withSortParam(current, next), { preventScrollReset: true }),
    [setParams],
  );

  const clearAll = useCallback(() => {
    setParams((current) => toSearchParams(EMPTY_FILTERS, current), { preventScrollReset: true });
  }, [setParams]);

  return { filters, sort, setFilter, setSort, clearAll };
}

/** Paged project list ("Load more"); keeps the previous results on screen while new filters load. */
export function useProjectList(query: ProjectListQuery) {
  return useInfiniteQuery({
    queryKey: [...qk.projectList(query), 'infinite'] as const,
    queryFn: ({ pageParam, signal }) => projectsApi.list({ ...query, page: pageParam }, signal),
    initialPageParam: 1,
    getNextPageParam: (lastPage) => nextPageParam(lastPage.meta),
    placeholderData: keepPreviousData,
  });
}
