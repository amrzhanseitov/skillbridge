import { useQuery } from '@tanstack/react-query';
import { FileQuestion } from 'lucide-react';
import { useParams } from 'react-router';
import { isApiError } from '../../api/client';
import { companyApi } from '../../api/endpoints';
import { qk } from '../../api/queryKeys';
import { PageContainer } from '../../components/layout/PageContainer';
import { ButtonLink } from '../../components/ui/Button';
import { EmptyState, ErrorState, PageLoader } from '../../components/ui/PageState';
import { useDocumentTitle } from '../../lib/useDocumentTitle';
import { ApplicantGroups } from './manage/ApplicantSections';
import { ProjectHeader } from './manage/ProjectHeader';
import { ProjectStats } from './manage/ProjectStats';

function ProjectNotFound() {
  return (
    <EmptyState
      icon={<FileQuestion strokeWidth={2} nonScalingStroke className="size-6" aria-hidden />}
      title="Project not found"
      description="This listing does not exist or belongs to another company."
      action={
        <ButtonLink to="/company" size="md">
          Back to Company Console
        </ButtonLink>
      }
      className="min-h-[50vh]"
    />
  );
}

export function CompanyProjectPage() {
  const { projectId = '' } = useParams();
  const query = useQuery({
    queryKey: qk.companyProject(projectId),
    queryFn: () => companyApi.project(projectId),
  });
  useDocumentTitle(query.data ? query.data.project.title : 'Manage project');

  if (query.isPending) {
    return (
      <PageContainer className="pt-12 pb-20">
        <PageLoader />
      </PageContainer>
    );
  }

  if (query.isError) {
    const notFound = isApiError(query.error) && (query.error.status === 404 || query.error.status === 403);
    return (
      <PageContainer className="pt-12 pb-20">
        {notFound ? (
          <ProjectNotFound />
        ) : (
          <ErrorState error={query.error} title="We could not load this project" onRetry={() => void query.refetch()} />
        )}
      </PageContainer>
    );
  }

  const { project, applicants } = query.data;
  const pendingCount = applicants.filter((applicant) => applicant.status === 'applied').length;
  return (
    <PageContainer className="flex flex-col gap-8 pt-12 pb-20">
      <ProjectHeader project={project} pendingCount={pendingCount} />
      <ProjectStats applicants={applicants} />
      <ApplicantGroups projectId={project.id} applicants={applicants} projectStatus={project.status} />
    </PageContainer>
  );
}
