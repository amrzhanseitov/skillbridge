import { useQuery } from '@tanstack/react-query';
import { Eye, UserRoundX } from 'lucide-react';
import { Link, useParams } from 'react-router';
import { isApiError } from '../../api/client';
import { studentsApi } from '../../api/endpoints';
import { qk } from '../../api/queryKeys';
import { useAuth } from '../../auth/useAuth';
import { PageContainer } from '../../components/layout/PageContainer';
import { ButtonLink } from '../../components/ui/Button';
import { EmptyState, ErrorState } from '../../components/ui/PageState';
import { useDocumentTitle } from '../../lib/useDocumentTitle';
import { ProfileSkeleton } from './ProfileSkeleton';
import { ProfileView } from './ProfileView';
import { PROFILE_NOT_AVAILABLE, PROFILE_NOT_AVAILABLE_HINT } from './visibility';

/** `/profile` — the signed-in student's own profile (route is student-only). */
export function StudentProfilePage() {
  useDocumentTitle('My Profile');
  const query = useQuery({ queryKey: qk.myProfile, queryFn: studentsApi.myProfile });

  if (query.isPending) return <ProfileSkeleton />;
  if (query.isError) {
    return <ErrorState error={query.error} title="We could not load your profile" onRetry={() => void query.refetch()} />;
  }
  return <ProfileView data={query.data} isOwner />;
}

function OwnPublicViewBanner() {
  return (
    <div className="border-b border-info/15 bg-info-bg">
      <PageContainer className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-2.5">
        <p className="flex items-center gap-2 text-13 font-medium text-info-ink">
          <Eye nonScalingStroke className="size-4 shrink-0" aria-hidden />
          This is how companies see your profile.
        </p>
        <Link to="/profile" className="text-13 font-semibold text-info-ink hover:underline">
          Back to my profile
        </Link>
      </PageContainer>
    </div>
  );
}

function StudentNotFound() {
  return (
    <EmptyState
      className="flex-1 py-24"
      icon={<UserRoundX nonScalingStroke className="size-6" aria-hidden />}
      title={PROFILE_NOT_AVAILABLE}
      description={PROFILE_NOT_AVAILABLE_HINT}
      action={
        <ButtonLink to="/projects" variant="outline" size="sm">
          Browse projects
        </ButtonLink>
      }
    />
  );
}

/** `/students/:studentId` — public profile as companies see it (no completion meter, no edit actions). */
export function PublicProfilePage() {
  const { studentId = '' } = useParams();
  const { user } = useAuth();
  const query = useQuery({
    queryKey: qk.studentProfile(studentId),
    queryFn: () => studentsApi.profile(studentId),
    enabled: studentId !== '',
  });
  const notFound = studentId === '' || (isApiError(query.error) && query.error.status === 404);
  useDocumentTitle(notFound ? PROFILE_NOT_AVAILABLE : (query.data?.profile.fullName ?? 'Student profile'));

  if (notFound) return <StudentNotFound />;
  if (query.isPending) return <ProfileSkeleton />;
  if (query.isError) {
    return <ErrorState error={query.error} title="We could not load this profile" onRetry={() => void query.refetch()} />;
  }
  return (
    <>
      {user?.id === query.data.profile.id && <OwnPublicViewBanner />}
      <ProfileView data={{ ...query.data, completion: null }} isOwner={false} />
    </>
  );
}
