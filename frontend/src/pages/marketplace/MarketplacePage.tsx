import { useMemo } from 'react';
import { useAuth } from '../../auth/useAuth';
import { PageContainer } from '../../components/layout/PageContainer';
import { cn } from '../../lib/cn';
import { useDocumentTitle } from '../../lib/useDocumentTitle';
import { FIGMA_LINE_HEIGHTS } from './figma';
import { FilterBar } from './FilterBar';
import { hasActiveFilters, toListQuery } from './filters';
import { MarketplaceHero } from './MarketplaceHero';
import { ProjectResults } from './ProjectResults';
import { RecommendedStrip, useRecommendations } from './RecommendedStrip';
import { SearchBar } from './SearchBar';
import { SortSelect } from './SortSelect';
import { useMarketplaceFilters } from './useMarketplaceFilters';

/** `/projects` — public project marketplace (Figma: project-marketplace). */
export function MarketplacePage() {
  useDocumentTitle('Projects');
  const { user } = useAuth();
  const { filters, sort, setFilter, setSort, clearAll } = useMarketplaceFilters();
  const listQuery = useMemo(() => toListQuery(filters, sort), [filters, sort]);
  const filtered = hasActiveFilters(filters);
  // Signed-in students without a search or filter; shown only when there is at least one recommendation.
  const recommendations = useRecommendations(user?.role === 'student' && !filtered);
  const showRecommendations = recommendations.length > 0;

  return (
    <div className={cn('flex flex-1 flex-col', FIGMA_LINE_HEIGHTS)}>
      <MarketplaceHero />
      {/* Figma filter-container: 32px top/bottom, 64px sides, 16px gap. */}
      <PageContainer className="flex flex-col gap-4 py-8">
        <SearchBar value={filters.q} onSearch={(q) => setFilter('q', q)} />
        <div className="flex flex-wrap items-center justify-between gap-3">
          <FilterBar filters={filters} onChange={setFilter} onClearAll={clearAll} />
          <SortSelect value={sort} onChange={setSort} />
        </div>
      </PageContainer>
      {showRecommendations && (
        <PageContainer className="pb-12">
          <RecommendedStrip projects={recommendations} />
        </PageContainer>
      )}
      {/* Figma project-grid: 0 64px 80px. */}
      <PageContainer id="all-projects" className="flex scroll-mt-24 flex-col gap-5 pb-20">
        <h2 className={showRecommendations ? 'text-20 font-extrabold text-navy' : 'sr-only'}>
          {showRecommendations ? 'All projects' : 'Open projects'}
        </h2>
        <ProjectResults query={listQuery} filtered={filtered} onClearFilters={clearAll} />
      </PageContainer>
    </div>
  );
}
