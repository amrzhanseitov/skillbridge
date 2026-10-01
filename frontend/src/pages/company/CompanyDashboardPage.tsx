import { useQuery } from '@tanstack/react-query';
import { Plus, UserSearch } from 'lucide-react';
import { useState } from 'react';
import { companyApi } from '../../api/endpoints';
import { qk } from '../../api/queryKeys';
import type { CompanyDashboard } from '../../api/types';
import { PageContainer } from '../../components/layout/PageContainer';
import { ButtonLink } from '../../components/ui/Button';
import { ErrorState } from '../../components/ui/PageState';
import { useDocumentTitle } from '../../lib/useDocumentTitle';
import { ActivePostingsCard, ClosedPostingsCard } from './dashboard/ActivePostingsCard';
import { DashboardSkeleton } from './dashboard/DashboardSkeleton';
import { EditCompanyProfileModal } from './dashboard/EditCompanyProfileModal';
import { ProfileBanner } from './dashboard/ProfileBanner';
import { RecentApplicantsCard } from './dashboard/RecentApplicantsCard';
import { ReviewQueueCard } from './dashboard/ReviewQueueCard';
import { StatsDeck } from './dashboard/StatsDeck';

/**
 * Figma header-row: title stack (28/800 + 14px subtitle, 6px gap) and the 41px "Create New Project" button, with the
 * v0.0.2 "Find talent" outline button next to it.
 */
function ConsoleHeader() {
  return (
    <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between sm:gap-6">
      <div className="flex flex-col gap-1.5">
        <h1 className="text-28 font-extrabold text-navy">Company Console</h1>
        <p className="text-14 text-body max-lg:leading-[1.45]">
          Manage your student micro-projects, evaluate applications, and verify skill credentials.
        </p>
      </div>
      <div className="flex shrink-0 flex-wrap gap-3 self-start sm:self-auto">
        <ButtonLink to="/company/talent" variant="outline" size="md" icon={<UserSearch strokeWidth={2} nonScalingStroke className="size-4" aria-hidden />}>
          Find talent
        </ButtonLink>
        <ButtonLink to="/company/projects/new" size="md" icon={<Plus strokeWidth={2} nonScalingStroke className="size-4" aria-hidden />}>
          Create New Project
        </ButtonLink>
      </div>
    </div>
  );
}

/** All listings (open + closed) — fetched in parallel with the dashboard; only the closed ones are shown. */
function useAllListings() {
  return useQuery({ queryKey: qk.companyProjects, queryFn: () => companyApi.projects() });
}

/**
 * Closed listings under the active postings. Renders nothing while loading or when there are none (most companies),
 * so the Figma layout is unchanged; the query starts with the page, so it is normally ready with the dashboard.
 */
function ClosedListings() {
  const projects = useAllListings();
  if (projects.isError) {
    return (
      <p className="text-13 text-muted">
        Closed listings could not be loaded.{' '}
        <button type="button" onClick={() => void projects.refetch()} className="font-semibold text-navy hover:underline">
          Try again
        </button>
      </p>
    );
  }
  return <ClosedPostingsCard projects={projects.data ?? []} />;
}

function ConsoleContent({ data }: { readonly data: CompanyDashboard }) {
  const [editingProfile, setEditingProfile] = useState(false);
  const needsProfile = !data.company.description.trim();
  return (
    <>
      {needsProfile && <ProfileBanner onEdit={() => setEditingProfile(true)} />}
      <StatsDeck stats={data.stats} />
      <div className="flex flex-col gap-8 lg:flex-row lg:items-start">
        {/* Figma left-col: vertical stack, 32px gap. */}
        <div className="flex min-w-0 flex-1 flex-col gap-8">
          <ActivePostingsCard projects={data.activeProjects} />
          <ClosedListings />
        </div>
        <div className="flex w-full flex-col gap-8 lg:w-[400px] lg:shrink-0 xl:w-[480px]">
          <ReviewQueueCard queue={data.reviewQueue} />
          <RecentApplicantsCard applicants={data.recentApplicants} />
        </div>
      </div>
      {editingProfile && <EditCompanyProfileModal company={data.company} onClose={() => setEditingProfile(false)} />}
    </>
  );
}

export function CompanyDashboardPage() {
  useDocumentTitle('Company Console');
  const dashboard = useQuery({ queryKey: qk.companyDashboard, queryFn: () => companyApi.dashboard() });
  useAllListings(); // start the secondary request now instead of after the dashboard resolves

  return (
    <PageContainer className="flex flex-col gap-8 pt-12 pb-20">
      <ConsoleHeader />
      {dashboard.isPending ? (
        <DashboardSkeleton />
      ) : dashboard.isError ? (
        <ErrorState error={dashboard.error} title="We could not load your console" onRetry={() => void dashboard.refetch()} />
      ) : (
        <ConsoleContent data={dashboard.data} />
      )}
    </PageContainer>
  );
}
