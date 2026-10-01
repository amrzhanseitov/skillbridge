import { useQuery } from '@tanstack/react-query';
import { Bookmark, Tags } from 'lucide-react';
import { useMemo } from 'react';
import { shortlistApi } from '../../api/endpoints';
import { qk } from '../../api/queryKeys';
import type { ShortlistEntry } from '../../api/types';
import { Button, ButtonLink } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { EmptyState, ErrorState } from '../../components/ui/PageState';
import { cn } from '../../lib/cn';
import { OUTLINE_STROKE } from '../../lib/figma';
import { todayIso } from '../../lib/format';
import { TalentCard } from './TalentCard';
import { CardList, TalentLoadingGrid } from './TalentGrid';
import { tagsOf } from './useShortlist';

interface ShortlistPanelProps {
  /** The selected tag ('' = all), case-insensitive. */
  readonly tag: string;
  readonly onTagChange: (tag: string) => void;
}

const CHIP = 'inline-flex h-8 items-center gap-1.5 rounded-full border px-3.5 text-13 font-medium whitespace-nowrap transition-colors';

function hasTag(entry: ShortlistEntry, tag: string): boolean {
  return entry.tags.some((own) => own.toLowerCase() === tag.toLowerCase());
}

interface TagFilterProps {
  readonly entries: readonly ShortlistEntry[];
  readonly tag: string;
  readonly onTagChange: (tag: string) => void;
}

/** "All · frontend · dataviz …" with counts; the tags are derived from the rows (no tags endpoint). */
function TagFilter({ entries, tag, onTagChange }: TagFilterProps) {
  const tags = tagsOf(entries);
  if (tags.length === 0) return null;
  const options = [{ value: '', label: 'All', count: entries.length }, ...tags.map((value) => ({ value, label: `#${value}`, count: entries.filter((entry) => hasTag(entry, value)).length }))];
  return (
    <div role="group" aria-label="Filter by tag" className="flex flex-wrap items-center gap-2">
      <Tags size={16} nonScalingStroke aria-hidden className="mr-1 text-muted" />
      {options.map((option) => {
        const selected = option.value.toLowerCase() === tag.toLowerCase();
        return (
          <button
            key={option.value || 'all'}
            type="button"
            aria-pressed={selected}
            aria-label={`${option.label}, ${option.count === 1 ? '1 student' : `${option.count} students`}`}
            onClick={() => onTagChange(option.value)}
            className={cn(
              CHIP,
              selected ? 'border-navy bg-navy text-white hover:bg-navy-hover' : 'border-line bg-white text-body hover:bg-subtle hover:text-navy',
            )}
          >
            {option.label}
            <span aria-hidden className={cn('text-12', selected ? 'text-white/70' : 'text-muted')}>
              {option.count}
            </span>
          </button>
        );
      })}
    </div>
  );
}

function EmptyShortlist() {
  return (
    <Card>
      <EmptyState
        icon={<Bookmark className="size-6" aria-hidden />}
        title="Your shortlist is empty"
        description="Bookmark students in Search to keep them here, with private notes and tags only your company can see."
        action={
          <ButtonLink to={{ search: '' }} variant="outline" size="md" className={OUTLINE_STROKE}>
            Find students
          </ButtonLink>
        }
      />
    </Card>
  );
}

/** The Shortlist tab: the saved pool as the same card grid, with "Your note", tag pills and a tag filter. */
export function ShortlistPanel({ tag, onTagChange }: ShortlistPanelProps) {
  const list = useQuery({ queryKey: qk.shortlistEntries({}), queryFn: () => shortlistApi.list() });
  const entries = useMemo(() => list.data ?? [], [list.data]);
  const visible = useMemo(() => (tag ? entries.filter((entry) => hasTag(entry, tag)) : entries), [entries, tag]);
  const today = todayIso();

  if (list.isPending) return <TalentLoadingGrid label="Loading your shortlist" />;
  if (list.isError) {
    return (
      <Card>
        <ErrorState error={list.error} title="We could not load your shortlist" onRetry={() => void list.refetch()} />
      </Card>
    );
  }
  if (entries.length === 0) return <EmptyShortlist />;
  return (
    <div className="flex flex-col gap-6">
      <TagFilter entries={entries} tag={tag} onTagChange={onTagChange} />
      {visible.length === 0 ? (
        <Card>
          <EmptyState
            title={`Nobody is tagged “${tag}”`}
            description="Pick another tag or show the whole shortlist."
            action={
              <Button variant="outline" size="md" className={OUTLINE_STROKE} onClick={() => onTagChange('')}>
                Show all
              </Button>
            }
          />
        </Card>
      ) : (
        <CardList
          label="Shortlisted students"
          items={visible}
          keyOf={(entry) => entry.student.id}
          render={(entry) => <TalentCard card={entry} today={today} showNote />}
        />
      )}
    </div>
  );
}
