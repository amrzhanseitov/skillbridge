import { useQuery, type UseQueryResult } from '@tanstack/react-query';
import { SearchX } from 'lucide-react';
import { useParams } from 'react-router';
import { isApiError } from '../../api/client';
import { studentsApi } from '../../api/endpoints';
import { qk } from '../../api/queryKeys';
import type { SkillPassport, StudentVisibility } from '../../api/types';
import { useAuth } from '../../auth/useAuth';
import { PageContainer } from '../../components/layout/PageContainer';
import { ButtonLink } from '../../components/ui/Button';
import { EmptyState, ErrorState } from '../../components/ui/PageState';
import { useDocumentTitle } from '../../lib/useDocumentTitle';
import { useOwnVisibility } from '../profile/useVisibility';
import { PROFILE_NOT_AVAILABLE, PROFILE_NOT_AVAILABLE_HINT } from '../profile/visibility';
import { PassportSkeleton } from './PassportSkeleton';
import { PassportView } from './PassportView';

/** /passport — the signed-in student's own passport (route is student-only). */
export function SkillPassportPage() {
  useDocumentTitle('Skill Passport');
  const query = useQuery({ queryKey: qk.myPassport, queryFn: () => studentsApi.myPassport() });
  const visibility = useOwnVisibility(true);
  return <PassportScreen query={query} isOwner visibility={visibility} />;
}

/** /students/:studentId/passport — public passport; the owner viewing it still gets the owner actions. */
export function PublicPassportPage() {
  const { studentId = '' } = useParams();
  const { user } = useAuth();
  const query = useQuery({ queryKey: qk.studentPassport(studentId), queryFn: () => studentsApi.passport(studentId) });
  useDocumentTitle(publicTitle(query));
  const isOwner = user?.role === 'student' && user.id === studentId;
  const visibility = useOwnVisibility(isOwner);
  return <PassportScreen query={query} isOwner={isOwner} visibility={visibility} />;
}

function isNotFound(error: unknown): boolean {
  return isApiError(error) && error.status === 404;
}

function publicTitle(query: UseQueryResult<SkillPassport>): string {
  if (query.data) return `${query.data.profile.fullName}'s Skill Passport`;
  return isNotFound(query.error) ? PROFILE_NOT_AVAILABLE : 'Skill Passport';
}

interface PassportScreenProps {
  readonly query: UseQueryResult<SkillPassport>;
  readonly isOwner: boolean;
  readonly visibility: StudentVisibility | null;
}

function PassportScreen({ query, isOwner, visibility }: PassportScreenProps) {
  if (query.isPending) return <PassportSkeleton />;
  if (!query.data) {
    if (isNotFound(query.error)) return <PassportNotFound />;
    return (
      <PageContainer className="py-12">
        <ErrorState error={query.error} title="We could not load this Skill Passport" onRetry={() => void query.refetch()} />
      </PageContainer>
    );
  }
  return <PassportView passport={query.data} isOwner={isOwner} visibility={visibility} />;
}

function PassportNotFound() {
  return (
    <PageContainer className="py-16">
      <h1 className="sr-only">Skill Passport</h1>
      <EmptyState
        icon={<SearchX className="size-6" aria-hidden />}
        title={PROFILE_NOT_AVAILABLE}
        description={PROFILE_NOT_AVAILABLE_HINT}
        action={
          <ButtonLink to="/projects" variant="outline" size="md">
            Browse projects
          </ButtonLink>
        }
      />
    </PageContainer>
  );
}
