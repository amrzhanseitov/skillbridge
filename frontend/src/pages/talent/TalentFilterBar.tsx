import { useQuery } from '@tanstack/react-query';
import { BadgeCheck, Clock } from 'lucide-react';
import { useMemo, type ReactNode } from 'react';
import { companyApi, talentApi } from '../../api/endpoints';
import { qk } from '../../api/queryKeys';
import type { CompanyProjectRow, TalentSort } from '../../api/types';
import { FilterDropdown } from '../../components/ui/FilterDropdown';
import type { FilterOption, OptionsStatus } from '../../components/ui/filterMenu';
import { cn } from '../../lib/cn';
import { SkillsFilter } from './SkillsFilter';
import { hasActiveFilters, hasTarget, MIN_RATING_OPTIONS, sortOptions, type TalentSearchState } from './talentFilters';
import type { SetTalentFilter } from './useTalentState';

const FILTERS_STALE_MS = 5 * 60 * 1000;
const SEARCHABLE_THRESHOLD = 8;
const PROJECT_LABEL_MAX = 32;

interface TalentFilterBarProps {
  readonly state: TalentSearchState;
  readonly onChange: SetTalentFilter;
  readonly onClearAll: () => void;
}

function statusOf(query: { readonly isPending: boolean; readonly isError: boolean }): OptionsStatus {
  if (query.isPending) return 'loading';
  return query.isError ? 'error' : 'ready';
}

function toOptions(values: readonly string[]): readonly FilterOption<string>[] {
  return values.map((value) => ({ value, label: value }));
}

function shorten(title: string): string {
  return title.length > PROJECT_LABEL_MAX ? `${title.slice(0, PROJECT_LABEL_MAX - 1).trimEnd()}…` : title;
}

/** Open listings first; closed or expired ones stay selectable (their skills are still a useful target). */
function projectOptions(projects: readonly CompanyProjectRow[]): readonly FilterOption<string>[] {
  const live = (project: CompanyProjectRow) => project.status === 'open' && !project.isExpired;
  return [...projects.filter(live), ...projects.filter((project) => !live(project))].map((project) => ({
    value: project.id,
    label: live(project) ? shorten(project.title) : `${shorten(project.title)} (closed)`,
  }));
}

function useFilterOptions() {
  const filters = useQuery({ queryKey: qk.talentFilters, queryFn: talentApi.filters, staleTime: FILTERS_STALE_MS });
  const projects = useQuery({ queryKey: qk.companyProjects, queryFn: companyApi.projects, staleTime: FILTERS_STALE_MS });
  const skills = useMemo(() => toOptions(filters.data?.skills ?? []), [filters.data]);
  const universities = useMemo(() => toOptions(filters.data?.universities ?? []), [filters.data]);
  const projectChoices = useMemo(() => projectOptions(projects.data ?? []), [projects.data]);
  const retryFilters = () => void filters.refetch();
  return {
    skills: { options: skills, status: statusOf(filters), retry: retryFilters },
    universities: { options: universities, status: statusOf(filters), retry: retryFilters },
    projects: { options: projectChoices, status: statusOf(projects), retry: () => void projects.refetch() },
  };
}

interface ToggleChipProps {
  readonly pressed: boolean;
  readonly onToggle: () => void;
  readonly icon: ReactNode;
  readonly children: ReactNode;
}

/** A filter chip that is simply on or off (same box as FilterDropdown). */
function ToggleChip({ pressed, onToggle, icon, children }: ToggleChipProps) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      onClick={onToggle}
      className={cn(
        'flex h-[37px] items-center gap-2 rounded-lg border bg-white px-[15px] text-14 font-medium whitespace-nowrap transition-colors hover:bg-subtle',
        pressed ? 'border-navy text-navy' : 'border-line text-body',
      )}
    >
      {icon}
      {children}
    </button>
  );
}

/** The marketplace filter row, for students: dropdown chips, on/off chips and "Clear all". */
export function TalentFilterBar({ state, onChange, onClearAll }: TalentFilterBarProps) {
  const options = useFilterOptions();
  return (
    <div className="flex flex-wrap items-center gap-3">
      <FilterDropdown
        label="Match against project"
        options={options.projects.options}
        value={state.forProject}
        onChange={(value) => onChange('forProject', value)}
        status={options.projects.status}
        onRetry={options.projects.retry}
        emptyText="Post a project to match students against it"
      />
      <SkillsFilter
        skills={state.skills}
        onChange={(skills) => onChange('skills', skills)}
        options={options.skills.options}
        status={options.skills.status}
        onRetry={options.skills.retry}
      />
      <ToggleChip
        pressed={state.verifiedOnly}
        onToggle={() => onChange('verifiedOnly', !state.verifiedOnly)}
        icon={<BadgeCheck size={14} nonScalingStroke aria-hidden className={state.verifiedOnly ? 'text-success-ink' : 'text-muted'} />}
      >
        Verified only
      </ToggleChip>
      <FilterDropdown
        label="Rating"
        options={MIN_RATING_OPTIONS}
        value={state.minRating === null ? null : String(state.minRating)}
        onChange={(value) => onChange('minRating', value === null ? null : Number(value))}
      />
      <FilterDropdown
        label="University"
        options={options.universities.options}
        value={state.university}
        onChange={(value) => onChange('university', value)}
        searchable={options.universities.options.length > SEARCHABLE_THRESHOLD}
        searchLabel="Filter universities"
        status={options.universities.status}
        onRetry={options.universities.retry}
        emptyText="No universities listed yet"
      />
      <ToggleChip
        pressed={state.availableNow}
        onToggle={() => onChange('availableNow', !state.availableNow)}
        icon={<Clock size={14} nonScalingStroke aria-hidden className={state.availableNow ? 'text-success-ink' : 'text-muted'} />}
      >
        Available now
      </ToggleChip>
      {hasActiveFilters(state) && (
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

interface SortDropdownProps {
  readonly state: TalentSearchState;
  readonly onChange: SetTalentFilter;
}

/** "Sort: Best match" (only with a target), Highest rated, Most verified skills, Newest. */
export function SortDropdown({ state, onChange }: SortDropdownProps) {
  const sorts = sortOptions(hasTarget(state)).map((option) => ({ ...option, label: `Sort: ${option.label}` }));
  const value = state.sort === 'match' && !hasTarget(state) ? null : state.sort;
  return <FilterDropdown<TalentSort> label="Sort" options={sorts} value={value} onChange={(next) => onChange('sort', next)} />;
}
