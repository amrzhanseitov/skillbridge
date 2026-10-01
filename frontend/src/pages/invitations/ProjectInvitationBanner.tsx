import { CircleCheckBig, Hourglass, MailOpen } from 'lucide-react';
import { useId, useState } from 'react';
import type { MyApplication, ProjectDetails } from '../../api/types';
import { useAuth } from '../../auth/useAuth';
import { Button, ButtonLink } from '../../components/ui/Button';
import { cn } from '../../lib/cn';
import { formatShortDate } from '../../lib/format';
import { MessageButton } from '../messages/widgets';
import { CompanyTrustTag, QuotedMessage, SafetyHint, signatureOf } from './InvitationBits';
import { AcceptInvitationDialog, DeclineInvitationDialog, type InvitationTarget } from './InvitationDialogs';

type BannerProject = Pick<ProjectDetails, 'id' | 'title' | 'company' | 'myInvitation'> &
  Partial<Pick<ProjectDetails, 'myApplication' | 'durationWeeks'>>;

export interface ProjectInvitationBannerProps {
  /**
   * The project page's data. The banner decides by itself when to show, so the page can render it unconditionally:
   * while the signed-in student has a pending `myInvitation` and no live `myApplication` it replaces Apply with
   * Accept & start / Decline; after Accept & start it keeps "You're in!" even once the refetched project no longer
   * carries the invitation; otherwise it renders nothing.
   */
  readonly project: BannerProject;
  readonly className?: string;
}

const BANNER = 'flex flex-col gap-4 rounded-xl border p-5 sm:p-6';

/** After Accept & start: the project runs, so point to the thread and My Projects. */
function StartedBanner({ companyName, application, className }: { readonly companyName: string; readonly application: MyApplication; readonly className?: string }) {
  const headingId = useId();
  return (
    <section aria-labelledby={headingId} className={cn(BANNER, 'border-success/30 bg-success-bg', className)}>
      <div className="flex items-start gap-3">
        <CircleCheckBig size={20} nonScalingStroke className="mt-0.5 size-5 shrink-0 text-success-ink" aria-hidden />
        <div className="flex flex-col gap-1">
          <h2 id={headingId} className="text-16 font-bold text-navy">
            You're in! The project has started
          </h2>
          <p className="text-14 leading-[1.5] text-body">Say hi to {companyName} to agree on the first steps.</p>
        </div>
      </div>
      <div className="flex flex-wrap gap-3">
        <MessageButton applicationId={application.id} counterpartName={companyName} label={`Say hi to ${companyName}`} />
        <ButtonLink to="/my-projects?tab=active" variant="outline" size="sm">
          Go to My Projects
        </ButtonLink>
      </div>
    </section>
  );
}

type Dialog = 'accept' | 'decline' | null;

/** Mirrors the project page's rule: a live application (anything but withdrawn) takes the invitation's place. */
function hasLiveApplication(project: BannerProject): boolean {
  const application = project.myApplication;
  return Boolean(application) && application?.status !== 'withdrawn';
}

/** "{Company} invited you": info banner on the project page, in place of Apply, with Accept & start and Decline. */
export function ProjectInvitationBanner({ project, className }: ProjectInvitationBannerProps) {
  const headingId = useId();
  const { user } = useAuth();
  const [dialog, setDialog] = useState<Dialog>(null);
  const [started, setStarted] = useState<MyApplication | null>(null);
  const { company, myInvitation: invitation } = project;
  if (started?.project.id === project.id) {
    return <StartedBanner companyName={company.name} application={started} className={className} />;
  }
  if (!invitation || user?.role !== 'student' || hasLiveApplication(project)) return null;
  const target: InvitationTarget = {
    invitationId: invitation.id,
    projectTitle: project.title,
    companyName: company.name,
    durationWeeks: project.durationWeeks,
  };
  return (
    <section aria-labelledby={headingId} className={cn(BANNER, 'border-info/30 bg-info-bg', className)}>
      <div className="flex items-start gap-3">
        <MailOpen size={20} nonScalingStroke className="mt-0.5 size-5 shrink-0 text-info-ink" aria-hidden />
        <div className="flex min-w-0 flex-col gap-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <h2 id={headingId} className="text-16 font-bold text-navy">
              {company.name} invited you
            </h2>
            <CompanyTrustTag isVerified={company.isVerified} />
          </div>
          <p className="flex items-center gap-1.5 text-13 font-medium text-info-ink">
            <Hourglass size={14} nonScalingStroke className="size-3.5 shrink-0" aria-hidden />
            <time dateTime={invitation.expiresOn}>Accept by {formatShortDate(invitation.expiresOn)}</time>
          </p>
        </div>
      </div>
      <QuotedMessage message={invitation.message} signature={signatureOf(invitation.invitedBy, company.name)} className="bg-white" />
      {!company.isVerified && <SafetyHint companyName={company.name} className="bg-white" />}
      <p className="text-13 leading-[1.5] text-body">No application needed: accepting starts the project right away.</p>
      <div className="flex flex-wrap gap-3">
        <Button size="md" onClick={() => setDialog('accept')} className="max-sm:flex-1">
          Accept &amp; start
        </Button>
        <Button variant="outline" size="md" onClick={() => setDialog('decline')} className="max-sm:flex-1">
          Decline
        </Button>
      </div>
      {dialog === 'accept' && <AcceptInvitationDialog target={target} onClose={() => setDialog(null)} onAccepted={setStarted} />}
      {dialog === 'decline' && <DeclineInvitationDialog target={target} onClose={() => setDialog(null)} />}
    </section>
  );
}
