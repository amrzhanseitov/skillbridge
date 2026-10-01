import { ArrowRight, Info, LayoutDashboard, Plus } from 'lucide-react';
import { PageContainer } from '../../../components/layout/PageContainer';
import { Button, ButtonLink } from '../../../components/ui/Button';
import { useAuth } from '../../../auth/useAuth';
import { COMPANY_SIGNUP_PATH, useSwitchToCompany } from './useSwitchToCompany';

function StudentCtas() {
  const { switching, switchToCompany } = useSwitchToCompany();
  return (
    <div className="flex flex-col items-center gap-4">
      <p className="inline-flex items-center gap-2 rounded-full bg-white/10 px-4 py-2 text-14 font-medium text-white">
        <Info strokeWidth={2} nonScalingStroke className="size-4 shrink-0 text-muted" aria-hidden />
        You’re signed in as a student
      </p>
      <Button variant="outline" size="xl" loading={switching} onClick={() => void switchToCompany()}>
        Create a company account
      </Button>
      <p className="text-13 text-muted">We’ll sign you out of your student account first.</p>
    </div>
  );
}

/** Role-aware calls to action on the navy hero ("outline" renders white-on-navy here). */
function HeroCtas() {
  const { user, isLoading } = useAuth();
  if (isLoading) return <div className="h-[47px]" aria-hidden />;
  if (user?.role === 'student') return <StudentCtas />;
  if (user?.role === 'company') {
    return (
      <div className="flex flex-wrap justify-center gap-4">
        <ButtonLink to="/company" variant="outline" size="xl" icon={<LayoutDashboard strokeWidth={2} nonScalingStroke className="size-[18px]" aria-hidden />}>
          Open Company Console
        </ButtonLink>
        <ButtonLink to="/company/projects/new" variant="inverse" size="xl" icon={<Plus strokeWidth={2} nonScalingStroke className="size-[18px]" aria-hidden />}>
          Publish a micro-project
        </ButtonLink>
      </div>
    );
  }
  return (
    <div className="flex flex-wrap justify-center gap-4">
      <ButtonLink to={COMPANY_SIGNUP_PATH} variant="outline" size="xl">
        Create a company account
      </ButtonLink>
      <ButtonLink to="/projects" variant="inverse" size="xl" icon={<ArrowRight strokeWidth={2} nonScalingStroke className="order-last size-[18px]" aria-hidden />}>
        Browse live projects
      </ButtonLink>
    </div>
  );
}

/** Navy hero in the marketplace style: 64px padding, 48/800 white title, 18px muted subtitle (1.5). */
export function LandingHero() {
  return (
    <section aria-labelledby="for-companies-title" className="bg-navy">
      <PageContainer className="flex flex-col items-center gap-5 py-16 text-center">
        <h1 id="for-companies-title" className="max-w-[900px] text-32 font-extrabold text-balance text-white sm:text-48">
          Hire proven talent through real <span className="whitespace-nowrap">micro-projects</span>
        </h1>
        <p className="max-w-[700px] text-16 leading-[1.5] text-muted sm:text-18">
          Publish a scoped task from your backlog, work with motivated students, and verify their skills through real
          deliverables before you ever make a hire.
        </p>
        <div className="mt-3">
          <HeroCtas />
        </div>
      </PageContainer>
    </section>
  );
}
