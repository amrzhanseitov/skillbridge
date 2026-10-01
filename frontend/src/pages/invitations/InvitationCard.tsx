import { AlarmClock, Calendar, DollarSign, Hourglass, MapPin } from 'lucide-react';
import { useId, type ReactNode } from 'react';
import { Link } from 'react-router';
import type { StudentInvitation } from '../../api/types';
import { CompanyLogo } from '../../components/ui/Avatar';
import { Button, ButtonLink } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { Pill } from '../../components/ui/Pill';
import { SkillEvidenceList } from '../../components/ui/SkillEvidenceList';
import { cn } from '../../lib/cn';
import { daysBetween } from '../../lib/dates';
import { formatDate, formatShortDate, formatStipend, formatWeeks, formatWorkFormat, todayIso } from '../../lib/format';
import { MessageButton } from '../messages/widgets';
import { CompanyTrustTag, QuotedMessage, SafetyHint, signatureOf } from './InvitationBits';
import { STUDENT_STATUS } from './invitationCopy';

/** Figma icons keep a 2px stroke at 14px. */
const ICON = { size: 14, nonScalingStroke: true, 'aria-hidden': true, className: 'shrink-0' } as const;
/** Expiry within this many days is shown in the warning colour. */
const EXPIRES_SOON_DAYS = 3;

export interface InvitationCardActions {
  readonly onAccept: (invitation: StudentInvitation) => void;
  readonly onDecline: (invitation: StudentInvitation) => void;
}

interface InvitationCardProps extends InvitationCardActions {
  readonly invitation: StudentInvitation;
}

function MetaItem({ icon, children, className }: { readonly icon: ReactNode; readonly children: ReactNode; readonly className?: string }) {
  return (
    <span className={cn('flex items-center gap-1.5 text-13 whitespace-nowrap text-body', className)}>
      {icon}
      {children}
    </span>
  );
}

function ProjectMeta({ project }: { readonly project: StudentInvitation['project'] }) {
  const paid = Boolean(project.isPaid && project.stipendUsd);
  return (
    <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
      <MetaItem icon={<Calendar {...ICON} />}>{formatWeeks(project.durationWeeks)}</MetaItem>
      <MetaItem icon={<MapPin {...ICON} />}>{formatWorkFormat(project.workFormat, project.location)}</MetaItem>
      <MetaItem
        className={paid ? 'font-semibold text-success' : undefined}
        icon={<DollarSign {...ICON} className={cn('shrink-0', paid ? 'text-success' : 'text-muted')} />}
      >
        {formatStipend(project.isPaid, project.stipendUsd)}
      </MetaItem>
      <MetaItem icon={<AlarmClock {...ICON} className="shrink-0 text-danger" />}>Deadline: {formatDate(project.deadline)}</MetaItem>
    </div>
  );
}

/** "Expires Oct 09" for pending invitations (warning colour in the last days), otherwise the status pill. */
function StatusMark({ invitation }: { readonly invitation: StudentInvitation }) {
  if (invitation.status !== 'pending') {
    const look = STUDENT_STATUS[invitation.status];
    return <Pill tone={look.tone}>{look.label}</Pill>;
  }
  const soon = daysBetween(todayIso(), invitation.expiresOn) <= EXPIRES_SOON_DAYS;
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-12 font-semibold whitespace-nowrap',
        soon ? 'bg-warning-bg text-warning-ink' : 'bg-info-bg text-info-ink',
      )}
    >
      <Hourglass size={12} nonScalingStroke className="size-3 shrink-0" aria-hidden />
      <time dateTime={invitation.expiresOn}>Expires {formatShortDate(invitation.expiresOn)}</time>
    </span>
  );
}

function CardActions({ invitation, onAccept, onDecline, describedBy }: InvitationCardProps & { readonly describedBy: string }) {
  const { project } = invitation;
  const view = (
    <ButtonLink to={`/projects/${project.id}`} variant="ghost" size="sm" aria-describedby={describedBy} className="max-sm:w-full">
      View project
    </ButtonLink>
  );
  if (invitation.status === 'pending') {
    return (
      <>
        <Button size="sm" onClick={() => onAccept(invitation)} aria-describedby={describedBy} className="max-sm:flex-1">
          Accept &amp; start
        </Button>
        <Button variant="outline" size="sm" onClick={() => onDecline(invitation)} aria-describedby={describedBy} className="max-sm:flex-1">
          Decline
        </Button>
        {view}
      </>
    );
  }
  if (invitation.status === 'accepted' && invitation.applicationId) {
    return (
      <>
        <MessageButton applicationId={invitation.applicationId} counterpartName={project.company.name} label={`Say hi to ${project.company.name}`} />
        <ButtonLink to="/my-projects?tab=active" variant="outline" size="sm" aria-describedby={describedBy}>
          Go to Active
        </ButtonLink>
        {view}
      </>
    );
  }
  return view;
}

/**
 * The student's InvitationCard: company logo, verified (or "Not verified yet"), title 18/700, the quoted message
 * signed by the recruiter, meta rows, the student's skills against the project, expiry and actions. Invitations
 * that are no longer open are muted and carry a pill.
 */
export function InvitationCard({ invitation, onAccept, onDecline }: InvitationCardProps) {
  const titleId = useId();
  const { project } = invitation;
  const { company } = project;
  const muted = invitation.status !== 'pending' && invitation.status !== 'accepted';
  return (
    <Card
      role="article"
      aria-labelledby={titleId}
      className={cn('flex h-full w-full flex-col gap-5 p-5 sm:p-[23px]', muted && 'bg-page shadow-none')}
    >
      <div className="flex flex-col gap-3">
        <div className="flex items-center gap-3">
          <CompanyLogo company={company} size={40} className={cn(muted && 'opacity-60')} />
          <div className="flex min-w-0 flex-1 flex-wrap items-center gap-1.5">
            <span className="truncate text-14 font-medium text-body">{company.name}</span>
            <CompanyTrustTag isVerified={company.isVerified} />
          </div>
          <StatusMark invitation={invitation} />
        </div>
        <h3 id={titleId} className={cn('text-18 font-bold', muted ? 'text-body' : 'text-navy')}>
          <Link to={`/projects/${project.id}`} className="hover:underline">
            {project.title}
          </Link>
        </h3>
      </div>
      <QuotedMessage
        message={invitation.message}
        signature={signatureOf(invitation.invitedBy, company.name)}
        className={cn(muted && 'bg-white')}
      />
      <ProjectMeta project={project} />
      {invitation.match && (
        <div className="flex flex-col gap-2">
          <span className="text-12 leading-[15px] text-muted uppercase">Your skills</span>
          <SkillEvidenceList skills={invitation.match.skills} audience="student" label="Your skills for this project" />
        </div>
      )}
      {!company.isVerified && invitation.status === 'pending' && <SafetyHint companyName={company.name} />}
      <div className="mt-auto flex flex-wrap items-center gap-3 border-t border-line pt-4">
        <CardActions invitation={invitation} onAccept={onAccept} onDecline={onDecline} describedBy={titleId} />
      </div>
    </Card>
  );
}

/** Grey placeholder shaped like a card, shown while the list loads. */
export function InvitationCardSkeleton() {
  return (
    <Card aria-hidden className="flex w-full animate-pulse flex-col gap-5 p-[23px]">
      <div className="flex flex-col gap-3">
        <div className="flex items-center gap-3">
          <span className="size-10 rounded-lg bg-subtle" />
          <span className="h-3.5 w-28 rounded bg-subtle" />
        </div>
        <span className="h-4.5 w-[min(320px,70%)] rounded bg-subtle" />
      </div>
      <span className="h-16 rounded-lg bg-subtle" />
      <span className="h-3.5 w-3/4 rounded bg-subtle" />
      <div className="flex gap-3 border-t border-line pt-4">
        <span className="h-8 w-32 rounded-md bg-subtle" />
        <span className="h-8 w-24 rounded-md bg-subtle" />
      </div>
    </Card>
  );
}
