import { useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';
import { projectsApi } from '../../api/endpoints';
import { qk } from '../../api/queryKeys';
import {
  DURATION_OPTIONS,
  FORMAT_OPTIONS,
  PAID_OPTIONS,
  hasActiveFilters,
  type FilterOption,
  type MarketplaceFilters,
} from './filters';
import { FilterDropdown } from './FilterDropdown';
import type { OptionsStatus } from './menu';
import type { SetFilter } from './useMarketplaceFilters';

/** The skills menu gets a filter input once the list is longer than this. */
const SEARCHABLE_SKILLS_THRESHOLD = 8;
const FILTERS_STALE_MS = 5 * 60 * 1000;

interface FilterBarProps {
  readonly filters: MarketplaceFilters;
  readonly onChange: SetFilter;
  readonly onClearAll: () => void;
}

function useSkillOptions() {
  const query = useQuery({ queryKey: qk.projectFilters, queryFn: projectsApi.filters, staleTime: FILTERS_STALE_MS });
  const options = useMemo<readonly FilterOption<string>[]>(
    () => (query.data?.skills ?? []).map((skill) => ({ value: skill, label: skill })),
    [query.data],
  );
  const status: OptionsStatus = query.isPending ? 'loading' : query.isError ? 'error' : 'ready';
  return { options, status, retry: () => void query.refetch() };
}

/** Figma filters-row: chips with a 12px gap, plus "Clear all" while a search or filter is active. */
export function FilterBar({ filters, onChange, onClearAll }: FilterBarProps) {
  const skills = useSkillOptions();
  return (
    <div className="flex flex-wrap items-center gap-3">
      <FilterDropdown
        label="Skills"
        options={skills.options}
        value={filters.skill}
        onChange={(value) => onChange('skill', value)}
        searchable={skills.options.length > SEARCHABLE_SKILLS_THRESHOLD}
        searchLabel="Filter skills"
        status={skills.status}
        onRetry={skills.retry}
        emptyText="No skills listed yet"
      />
      <FilterDropdown
        label="Duration"
        options={DURATION_OPTIONS}
        value={filters.duration}
        onChange={(value) => onChange('duration', value)}
      />
      <FilterDropdown
        label="Paid/Unpaid"
        options={PAID_OPTIONS}
        value={filters.paid}
        onChange={(value) => onChange('paid', value)}
      />
      <FilterDropdown
        label="Remote/On-site"
        options={FORMAT_OPTIONS}
        value={filters.format}
        onChange={(value) => onChange('format', value)}
      />
      {hasActiveFilters(filters) && (
        <button
          type="button"
          onClick={onClearAll}
          className="rounded-md px-1.5 py-2 text-14 font-semibold text-navy underline-offset-4 hover:underline"
        >
          Clear all
        </button>
      )}
    </div>
  );
}
