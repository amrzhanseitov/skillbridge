import { FolderSearch, SearchX } from 'lucide-react';
import { useMemo } from 'react';
import type { ProjectListQuery } from '../../api/types';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { EmptyState, ErrorState } from '../../components/ui/PageState';
import { cn } from '../../lib/cn';
import { OUTLINE_STROKE } from './figma';
import { uniqueById } from './filters';
import { ProjectCard } from './ProjectCard';
import { ProjectCardSkeleton } from './ProjectCardSkeleton';
import { useProjectList } from './useMarketplaceFilters';

const SKELETON_COUNT = 6;
/** Figma project-grid: 3 columns with 24px gaps (2 under lg, 1 on phones). */
const GRID = 'grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3';

interface ProjectResultsProps {
  readonly query: ProjectListQuery;
  /** True when a search or filter is applied (changes the empty state). */
  readonly filtered: boolean;
  readonly onClearFilters: () => void;
}

function LoadingGrid() {
  return (
    <div aria-busy="true">
      <span className="sr-only" role="status">
        Loading projects
      </span>
      <div className={GRID}>
        {Array.from({ length: SKELETON_COUNT }, (_, index) => (
          <ProjectCardSkeleton key={index} />
        ))}
      </div>
    </div>
  );
}

function NoResults({ filtered, onClearFilters }: Pick<ProjectResultsProps, 'filtered' | 'onClearFilters'>) {
  return (
    <Card>
      {filtered ? (
        <EmptyState
          icon={<SearchX className="size-6" aria-hidden />}
          title="No projects match your filters"
          description="Try a different search term or remove a filter to see more projects."
          action={
            <Button variant="outline" size="md" className={OUTLINE_STROKE} onClick={onClearFilters}>
              Clear filters
            </Button>
          }
        />
      ) : (
        <EmptyState
          icon={<FolderSearch className="size-6" aria-hidden />}
          title="No open projects yet"
          description="Companies publish new micro-projects every week. Check back soon."
        />
      )}
    </Card>
  );
}

export function ProjectResults({ query, filtered, onClearFilters }: ProjectResultsProps) {
  const list = useProjectList(query);
  const projects = useMemo(() => uniqueById(list.data?.pages.flatMap((page) => page.items) ?? []), [list.data]);
  const total = list.data?.pages.at(-1)?.meta.total ?? projects.length;

  if (list.isPending) return <LoadingGrid />;
  if (!list.data) {
    return (
      <Card>
        <ErrorState error={list.error} title="We could not load projects" onRetry={() => void list.refetch()} />
      </Card>
    );
  }
  if (projects.length === 0) return <NoResults filtered={filtered} onClearFilters={onClearFilters} />;

  return (
    <div className="flex flex-col gap-10">
      <p className="sr-only" role="status">
        {total === 1 ? '1 project found' : `${total} projects found`}
      </p>
      <ul
        aria-busy={list.isPlaceholderData || undefined}
        className={cn(GRID, 'stagger transition-opacity', list.isPlaceholderData && 'opacity-60')}
      >
        {projects.map((project) => (
          <li key={project.id} className="grid">
            <ProjectCard project={project} />
          </li>
        ))}
      </ul>
      {/* While new filters load, the old results are only a placeholder: paging them would be wrong. */}
      {list.hasNextPage && !list.isPlaceholderData && (
        <div className="flex flex-col items-center gap-3">
          {list.isFetchNextPageError && (
            <p role="alert" className="text-14 text-danger-ink">
              Could not load more projects. Please try again.
            </p>
          )}
          <Button
            variant="outline"
            size="md"
            className={cn('px-6', OUTLINE_STROKE)}
            loading={list.isFetchingNextPage}
            onClick={() => void list.fetchNextPage()}
          >
            Load more projects
          </Button>
        </div>
      )}
    </div>
  );
}
