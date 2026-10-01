import { useQuery } from '@tanstack/react-query';
import { PartyPopper } from 'lucide-react';
import { useSearchParams } from 'react-router';
import { studentsApi } from '../../api/endpoints';
import { qk } from '../../api/queryKeys';
import { PageContainer } from '../../components/layout/PageContainer';
import { ErrorState } from '../../components/ui/PageState';
import { useDocumentTitle } from '../../lib/useDocumentTitle';
import { EditProfileForm } from './edit/EditProfileForm';
import { VisibilitySection } from './edit/VisibilitySection';

function WelcomeBanner() {
  return (
    <div role="status" className="flex items-start gap-3 rounded-xl border border-info/20 bg-info-bg p-4">
      <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-white text-info-ink ring-1 ring-info/20">
        <PartyPopper nonScalingStroke className="size-[18px]" aria-hidden />
      </span>
      <div className="flex flex-col gap-1">
        <p className="text-14 font-bold text-navy">Welcome to SkillBridge!</p>
        <p className="text-14 leading-[1.5] text-body">Complete your profile so companies can get to know you.</p>
      </div>
    </div>
  );
}

function FormSkeleton() {
  return (
    <div
      role="status"
      aria-label="Loading your profile"
      className="flex animate-pulse flex-col gap-7 rounded-xl border border-line bg-white p-6 shadow-card sm:p-10"
    >
      {[0, 1, 2].map((section) => (
        <div key={section} className="flex flex-col gap-4">
          <span className="block h-5 w-32 rounded-md bg-subtle" />
          <span className="block h-[45px] w-full rounded-lg bg-subtle" />
          <span className="block h-[45px] w-full rounded-lg bg-subtle" />
        </div>
      ))}
    </div>
  );
}

/** `/profile/edit` — same visual language as the Create Project form (720px sheet, 40px padding). */
export function EditProfilePage() {
  useDocumentTitle('Edit profile');
  const [params] = useSearchParams();
  const welcome = params.get('welcome') === '1';
  const query = useQuery({ queryKey: qk.myProfile, queryFn: studentsApi.myProfile });

  return (
    <PageContainer className="pt-8 pb-16 sm:pt-12 sm:pb-20">
      <div className="mx-auto flex w-full max-w-[720px] flex-col gap-6">
        <div className="flex flex-col gap-2">
          <h1 className="text-28 font-extrabold text-navy">Edit your profile</h1>
          <p className="text-14 leading-[1.5] text-body">This is what companies see when you apply.</p>
        </div>
        {welcome && <WelcomeBanner />}
        {query.data ? (
          <>
            <EditProfileForm profile={query.data.profile} />
            {query.data.visibility && <VisibilitySection visibility={query.data.visibility} />}
          </>
        ) : query.isPending ? (
          <FormSkeleton />
        ) : (
          <ErrorState error={query.error} title="We could not load your profile" onRetry={() => void query.refetch()} />
        )}
      </div>
    </PageContainer>
  );
}
