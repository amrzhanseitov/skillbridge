import { useQuery } from '@tanstack/react-query';
import { SearchX } from 'lucide-react';
import { useParams } from 'react-router';
import { isApiError } from '../../api/client';
import { projectsApi } from '../../api/endpoints';
import { qk } from '../../api/queryKeys';
import type { ProjectDetails } from '../../api/types';
import { useAuth } from '../../auth/useAuth';
import { PageContainer } from '../../components/layout/PageContainer';
import { ButtonLink } from '../../components/ui/Button';
import { EmptyState, ErrorState } from '../../components/ui/PageState';
import { cn } from '../../lib/cn';
import { useDocumentTitle } from '../../lib/useDocumentTitle';
import { ProjectInvitationBanner } from '../invitations/widgets';
import { FIGMA_LINE_HEIGHTS, OUTLINE_STROKE } from '../marketplace/figma';
import { CompanyCard } from './CompanyCard';
import { DeliverablesCard } from './DeliverablesCard';
import { DETAILS_COLUMNS, DETAILS_PAGE, LEFT_COLUMN, RIGHT_COLUMN } from './layout';
import { ProjectDetailsSkeleton } from './ProjectDetailsSkeleton';
import { ProjectOverviewCard } from './ProjectOverviewCard';
import { ProjectStatsCard } from './ProjectStatsCard';
import { YourFitCard } from './YourFitCard';

/**
 * Figma project-details plus the v0.0.2 student surfaces: the "{Company} invited you" banner (T2) above the columns
 * (it self-gates: pending invitation for a student without a live application, then "You're in!" after accepting),
 * and "Your fit" under the summary card.
 */
function ProjectDetailsView({ project }: { readonly project: ProjectDetails }) {
  const { user } = useAuth();
  return (
    <PageContainer className={DETAILS_PAGE}>
      <ProjectInvitationBanner project={project} />
      <div className={DETAILS_COLUMNS}>
        <div className={LEFT_COLUMN}>
          <ProjectOverviewCard project={project} />
          {project.deliverables.length > 0 && <DeliverablesCard deliverables={project.deliverables} />}
        </div>
        <div className={RIGHT_COLUMN}>
          <ProjectStatsCard project={project} />
          {user?.role === 'student' && project.match && <YourFitCard match={project.match} />}
          <CompanyCard company={project.company} />
        </div>
      </div>
    </PageContainer>
  );
}

function ProjectNotFound() {
  return (
    <PageContainer className="flex flex-1 flex-col items-center justify-center py-16">
      <EmptyState
        icon={<SearchX className="size-6" aria-hidden />}
        title="Project not found"
        description="This project may have been removed, or the link is incorrect."
        action={
          <ButtonLink to="/projects" variant="outline" size="md" className={OUTLINE_STROKE}>
            Browse projects
          </ButtonLink>
        }
      />
    </PageContainer>
  );
}

function ProjectDetailsContent({ projectId }: { readonly projectId: string }) {
  const query = useQuery({ queryKey: qk.project(projectId), queryFn: () => projectsApi.get(projectId) });
  const notFound = isApiError(query.error) && query.error.status === 404;
  useDocumentTitle(query.data?.title ?? (notFound ? 'Project not found' : undefined));

  // Keep showing loaded data if a background refetch fails.
  if (query.data) return <ProjectDetailsView project={query.data} />;
  if (query.isPending) return <ProjectDetailsSkeleton />;
  if (notFound) return <ProjectNotFound />;
  return (
    <PageContainer className="py-12">
      <ErrorState error={query.error} title="We could not load this project" onRetry={() => void query.refetch()} />
    </PageContainer>
  );
}

/** `/projects/:projectId` — public project details (Figma: project-details). */
export function ProjectDetailsPage() {
  const { projectId = '' } = useParams();
  return (
    <div className={cn('flex flex-1 flex-col', FIGMA_LINE_HEIGHTS)}>
      <ProjectDetailsContent projectId={projectId} />
    </div>
  );
}
