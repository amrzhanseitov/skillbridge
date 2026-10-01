import { useQuery } from '@tanstack/react-query';
import { SearchX } from 'lucide-react';
import { useParams } from 'react-router';
import { isApiError } from '../../api/client';
import { companyPublicApi } from '../../api/endpoints';
import { qk } from '../../api/queryKeys';
import type { CompanyPublicProfile } from '../../api/types';
import { PageContainer } from '../../components/layout/PageContainer';
import { ButtonLink } from '../../components/ui/Button';
import { EmptyState, ErrorState } from '../../components/ui/PageState';
import { cn } from '../../lib/cn';
import { FIGMA_LINE_HEIGHTS, OUTLINE_STROKE } from '../../lib/figma';
import { useDocumentTitle } from '../../lib/useDocumentTitle';
import { CompanyHeader } from './CompanyHeader';
import { CompanyPageSkeleton } from './CompanyPageSkeleton';
import { CompanyStats } from './CompanyStats';
import { PAGE_LAYOUT } from './layout';
import { OpenProjectsSection } from './OpenProjectsSection';
import { ReviewsSection } from './ReviewsSection';

function CompanyPublicView({ profile }: { readonly profile: CompanyPublicProfile }) {
  const { company, stats } = profile;
  return (
    <PageContainer className={cn(FIGMA_LINE_HEIGHTS, PAGE_LAYOUT)}>
      <CompanyHeader company={company} memberSince={stats.memberSince} />
      <CompanyStats stats={stats} />
      <OpenProjectsSection companyName={company.name} projects={profile.openProjects} total={stats.openProjects} />
      <ReviewsSection companyName={company.name} reviews={profile.recentReviews} />
    </PageContainer>
  );
}

function CompanyNotFound() {
  return (
    <PageContainer className="flex flex-1 flex-col items-center justify-center py-16">
      <EmptyState
        icon={<SearchX className="size-6" aria-hidden />}
        title="Company not found"
        description="This company page may have been removed, or the link is incorrect."
        action={
          <ButtonLink to="/projects" variant="outline" size="md" className={OUTLINE_STROKE}>
            Browse projects
          </ButtonLink>
        }
      />
    </PageContainer>
  );
}

/**
 * Public company page `/companies/:companyId` (feature 11): the header card, stats, open projects and "How we
 * review" excerpts. Anyone can open it; company names link here through `components/ui/CompanyLink`.
 */
export function CompanyPublicPage() {
  const { companyId = '' } = useParams();
  const query = useQuery({ queryKey: qk.companyPublic(companyId), queryFn: () => companyPublicApi.get(companyId) });
  const notFound = isApiError(query.error) && query.error.status === 404;
  useDocumentTitle(query.data?.company.name ?? (notFound ? 'Company not found' : undefined));

  // Keep showing loaded data if a background refetch fails.
  if (query.data) return <CompanyPublicView profile={query.data} />;
  if (query.isPending) return <CompanyPageSkeleton />;
  if (notFound) return <CompanyNotFound />;
  return (
    <PageContainer className="py-12">
      <ErrorState error={query.error} title="We could not load this company" onRetry={() => void query.refetch()} />
    </PageContainer>
  );
}
