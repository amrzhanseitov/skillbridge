import { Plus } from 'lucide-react';
import type { ReactNode } from 'react';
import { useAuth } from '../../../auth/useAuth';
import { ButtonLink } from '../../../components/ui/Button';
import { Card } from '../../../components/ui/Card';
import { COMPANY_SIGNUP_PATH } from './useSwitchToCompany';

interface CtaCopy {
  readonly title: string;
  readonly body: string;
  readonly actions: ReactNode;
}

function copyFor(role: 'student' | 'company' | undefined): CtaCopy {
  if (role === 'company') {
    return {
      title: 'Ready for your next micro-project?',
      body: 'Publish a new listing in a few minutes and start receiving applications today.',
      actions: (
        <>
          <ButtonLink to="/company" variant="secondary" size="lg">
            Open Company Console
          </ButtonLink>
          <ButtonLink to="/company/projects/new" size="lg" icon={<Plus strokeWidth={2} nonScalingStroke className="size-4" aria-hidden />}>
            Publish a micro-project
          </ButtonLink>
        </>
      ),
    };
  }
  if (role === 'student') {
    return {
      title: 'Looking for your next project instead?',
      body: 'Browse open micro-projects from verified companies and keep growing your Skill Passport.',
      actions: (
        <ButtonLink to="/projects" size="lg">
          Browse live projects
        </ButtonLink>
      ),
    };
  }
  return {
    title: 'Ready to meet your next hire?',
    body: 'Create a free company account and publish your first micro-project in about five minutes.',
    actions: (
      <>
        <ButtonLink to="/login?next=%2Fcompany" variant="secondary" size="lg">
          Sign in
        </ButtonLink>
        <ButtonLink to={COMPANY_SIGNUP_PATH} size="lg">
          Get started for free
        </ButtonLink>
      </>
    ),
  };
}

export function FinalCta() {
  const { user, isLoading } = useAuth();
  if (isLoading) return null;
  const copy = copyFor(user?.role);
  return (
    <section aria-labelledby="final-cta-title">
      <Card className="flex flex-col gap-6 p-[27px] sm:p-[39px] md:flex-row md:items-center md:justify-between">
        <div className="flex max-w-[640px] flex-col gap-2">
          <h2 id="final-cta-title" className="text-24 font-extrabold text-navy">
            {copy.title}
          </h2>
          <p className="text-15 leading-[1.6] text-body">{copy.body}</p>
        </div>
        <div className="flex flex-wrap gap-3">{copy.actions}</div>
      </Card>
    </section>
  );
}
