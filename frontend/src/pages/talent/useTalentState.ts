import { keepPreviousData, useInfiniteQuery } from '@tanstack/react-query';
import { useCallback, useMemo } from 'react';
import { useSearchParams } from 'react-router';
import { talentApi, type TalentPage } from '../../api/endpoints';
import { qk } from '../../api/queryKeys';
import type { PageMeta, TalentQuery } from '../../api/types';
import {
  EMPTY_TALENT_STATE,
  parseTab,
  parseTalentState,
  toTalentParams,
  withChange,
  type TalentSearchState,
  type TalentStateKey,
  type TalentTab,
} from './talentFilters';

export type SetTalentFilter = <K extends TalentStateKey>(key: K, value: TalentSearchState[K]) => void;

export interface TalentUrlState {
  readonly tab: TalentTab;
  readonly state: TalentSearchState;
  /** Shortlist tab: the selected tag (case-insensitive), '' for all. */
  readonly tag: string;
  readonly setFilter: SetTalentFilter;
  readonly clearAll: () => void;
  /** Applies a search from the hero on the Search tab. */
  readonly search: (q: string) => void;
  readonly setTag: (tag: string) => void;
}

/** Tabs, filters and the shortlist tag live in the URL, so reload, back/forward and shared links keep the view. */
export function useTalentUrlState(): TalentUrlState {
  const [params, setParams] = useSearchParams();
  const state = useMemo(() => parseTalentState(params), [params]);
  const tab = parseTab(params.get('tab'));
  const tag = (params.get('tag') ?? '').trim();

  const setFilter = useCallback<SetTalentFilter>(
    (key, value) => {
      setParams((current) => toTalentParams(withChange(parseTalentState(current), key, value), current), { preventScrollReset: true });
    },
    [setParams],
  );

  const clearAll = useCallback(() => {
    setParams((current) => toTalentParams(EMPTY_TALENT_STATE, current), { preventScrollReset: true });
  }, [setParams]);

  const search = useCallback(
    (q: string) => {
      setParams(
        (current) => {
          const next = toTalentParams(withChange(parseTalentState(current), 'q', q), current);
          next.delete('tab');
          return next;
        },
        { preventScrollReset: true },
      );
    },
    [setParams],
  );

  const setTag = useCallback(
    (next: string) => {
      setParams(
        (current) => {
          const copy = new URLSearchParams(current);
          if (next) copy.set('tag', next);
          else copy.delete('tag');
          return copy;
        },
        { preventScrollReset: true },
      );
    },
    [setParams],
  );

  return { tab, state, tag, setFilter, clearAll, search, setTag };
}

function nextPage(meta: PageMeta): number | undefined {
  return meta.page * meta.limit < meta.total ? meta.page + 1 : undefined;
}

/** Paged Talent search ("Load more"); keeps the previous cards on screen while new filters load. */
export function useTalentSearch(query: TalentQuery) {
  return useInfiniteQuery({
    queryKey: [...qk.talentSearch(query), 'infinite'] as const,
    queryFn: ({ pageParam, signal }): Promise<TalentPage> => talentApi.search({ ...query, page: pageParam }, signal),
    initialPageParam: 1,
    getNextPageParam: (lastPage) => nextPage(lastPage.meta),
    placeholderData: keepPreviousData,
    // A search spends the company's rate-limit budget (and unverified companies' daily card cap): no refetch on focus.
    refetchOnWindowFocus: false,
    staleTime: 60_000,
  });
}
