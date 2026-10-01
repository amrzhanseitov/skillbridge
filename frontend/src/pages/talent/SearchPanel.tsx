import { SearchX, UserRoundSearch } from 'lucide-react';
import { useMemo } from 'react';
import type { TalentCard as TalentCardData } from '../../api/types';
import { Button, ButtonLink } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { EmptyState, ErrorState } from '../../components/ui/PageState';
import { cn } from '../../lib/cn';
import { OUTLINE_STROKE } from '../../lib/figma';
import { todayIso } from '../../lib/format';
import { TalentCard } from './TalentCard';
import { SortDropdown, TalentFilterBar } from './TalentFilterBar';
import { hasActiveFilters, toTalentQuery, type TalentSearchState } from './talentFilters';
import { CardList, TalentLoadingGrid } from './TalentGrid';
import { useTalentSearch, type SetTalentFilter } from './useTalentState';

interface SearchPanelProps {
  readonly state: TalentSearchState;
  readonly onChange: SetTalentFilter;
  readonly onClearAll: () => void;
}

function uniqueCards(cards: readonly TalentCardData[]): TalentCardData[] {
  const seen = new Set<string>();
  return cards.filter((card) => {
    if (seen.has(card.student.id)) return false;
    seen.add(card.student.id);
    return true;
  });
}

function NoResults({ state, onChange, onClearAll }: SearchPanelProps) {
  if (!hasActiveFilters(state)) {
    return (
      <Card>
        <EmptyState
          icon={<UserRoundSearch className="size-6" aria-hidden />}
          title="Nobody has opted in yet"
          description="Students choose to be found. As soon as someone turns on “Let companies find me”, they show up here."
          action={
            <ButtonLink to="/company" variant="outline" size="md" className={OUTLINE_STROKE}>
              Back to Company Console
            </ButtonLink>
          }
        />
      </Card>
    );
  }
  return (
    <Card>
      <EmptyState
        icon={<SearchX className="size-6" aria-hidden />}
        title="No students match"
        description={
          state.verifiedOnly
            ? 'Try removing Verified only: many students have the skills but no completed project yet.'
            : 'Try a different search term or remove a filter to see more students.'
        }
        action={
          <div className="flex flex-wrap justify-center gap-3">
            {state.verifiedOnly && (
              <Button size="md" onClick={() => onChange('verifiedOnly', false)}>
                Remove Verified only
              </Button>
            )}
            <Button variant="outline" size="md" className={OUTLINE_STROKE} onClick={onClearAll}>
              Clear filters
            </Button>
          </div>
        }
      />
    </Card>
  );
}

function resultsText(total: number, matching: boolean): string {
  const students = total === 1 ? '1 student' : `${total} students`;
  return matching ? `${students}, best match first` : students;
}

function LoadMore({ list }: { readonly list: ReturnType<typeof useTalentSearch> }) {
  if (!list.hasNextPage || list.isPlaceholderData) return null;
  return (
    <div className="flex flex-col items-center gap-3 pt-4">
      {list.isFetchNextPageError && (
        <p role="alert" className="text-14 text-danger-ink">
          Could not load more students. Please try again.
        </p>
      )}
      <Button
        variant="outline"
        size="md"
        className={cn('px-6', OUTLINE_STROKE)}
        loading={list.isFetchingNextPage}
        onClick={() => void list.fetchNextPage()}
      >
        Load more students
      </Button>
    </div>
  );
}

/** Result grid (3/2/1 columns), "Load more" and every loading, error and empty state. */
function SearchResults({ state, onChange, onClearAll }: SearchPanelProps) {
  const query = useMemo(() => toTalentQuery(state), [state]);
  const list = useTalentSearch(query);
  const cards = useMemo(() => uniqueCards(list.data?.pages.flatMap((page) => page.items) ?? []), [list.data]);
  const total = list.data?.pages.at(-1)?.meta.total ?? cards.length;
  const matching = Boolean(state.forProject) && (state.sort === null || state.sort === 'match');
  const today = todayIso();

  if (list.isPending) return <TalentLoadingGrid label="Loading students" />;
  if (!list.data) {
    return (
      <Card>
        <ErrorState error={list.error} title="We could not load students" onRetry={() => void list.refetch()} />
      </Card>
    );
  }
  if (cards.length === 0) return <NoResults state={state} onChange={onChange} onClearAll={onClearAll} />;
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-14 text-body" role="status">
          {resultsText(total, matching)}
        </p>
        <SortDropdown state={state} onChange={onChange} />
      </div>
      <CardList
        label="Students"
        items={cards}
        keyOf={(card) => card.student.id}
        dimmed={list.isPlaceholderData}
        render={(card) => <TalentCard card={card} today={today} inviteProjectId={state.forProject ?? undefined} alwaysShowAvailability />}
      />
      <LoadMore list={list} />
    </div>
  );
}

/** The Search tab: the filter bar above the results. */
export function SearchPanel(props: SearchPanelProps) {
  return (
    <div className="flex flex-col gap-6">
      <TalentFilterBar state={props.state} onChange={props.onChange} onClearAll={props.onClearAll} />
      <SearchResults {...props} />
    </div>
  );
}
