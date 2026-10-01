import { AlarmClock, ArrowLeft, Calendar, DollarSign, Eye, MapPin, UserSearch } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router';
import type { ProjectDetails } from '../../../api/types';
import { ButtonLink } from '../../../components/ui/Button';
import { cn } from '../../../lib/cn';
import { formatDate, formatStipend, formatWeeks, formatWorkFormat, todayIso } from '../../../lib/format';
import { ExtendDeadlineButton } from '../shared/ExtendDeadlineButton';
import { Pill } from '../shared/Pill';
import { ListingStatusButton } from './ListingStatusButton';

function MetaItem({ icon, children, className }: { readonly icon: ReactNode; readonly children: ReactNode; readonly className?: string }) {
  return (
    <li className={cn('flex items-center gap-1.5', className)}>
      {icon}
      {children}
    </li>
  );
}

const ICON = 'size-4 shrink-0';

interface ProjectHeaderProps {
  readonly project: ProjectDetails;
  /** Applications waiting for a decision (offered for "Also decline" when closing). */
  readonly pendingCount: number;
}

const ACTION_ICON = 'size-4';

function ListingMeta({ project, isExpired }: { readonly project: ProjectDetails; readonly isExpired: boolean }) {
  return (
    <ul aria-label="Listing details" className="flex flex-wrap items-center gap-x-6 gap-y-2 text-14 text-body">
      <MetaItem
        icon={<AlarmClock strokeWidth={2} nonScalingStroke className={ICON} aria-hidden />}
        className={isExpired ? 'font-semibold text-warning-ink' : undefined}
      >
        Deadline: {formatDate(project.deadline)}
        {isExpired && ' (passed)'}
      </MetaItem>
      <MetaItem icon={<Calendar strokeWidth={2} nonScalingStroke className={ICON} aria-hidden />}>{formatWeeks(project.durationWeeks)}</MetaItem>
      <MetaItem
        icon={<DollarSign strokeWidth={2} nonScalingStroke className={ICON} aria-hidden />}
        className={project.isPaid ? 'font-semibold text-success' : undefined}
      >
        {formatStipend(project.isPaid, project.stipendUsd)}
      </MetaItem>
      <MetaItem icon={<MapPin strokeWidth={2} nonScalingStroke className={ICON} aria-hidden />}>
        {formatWorkFormat(project.workFormat, project.location)}
      </MetaItem>
    </ul>
  );
}

/** Full-width stacked buttons on phones, a wrapping row from 640px. */
function ListingActions({ project, pendingCount }: ProjectHeaderProps) {
  const isOpen = project.status === 'open';
  return (
    <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row sm:flex-wrap max-sm:[&>a]:w-full max-sm:[&>button]:w-full">
      {isOpen && (
        <ButtonLink
          to={`/company/talent?forProject=${encodeURIComponent(project.id)}`}
          variant="outline"
          size="md"
          icon={<UserSearch strokeWidth={2} nonScalingStroke className={ACTION_ICON} aria-hidden />}
        >
          Find matching students
        </ButtonLink>
      )}
      <ButtonLink to={`/projects/${encodeURIComponent(project.id)}`} variant="secondary" size="md" icon={<Eye strokeWidth={2} nonScalingStroke className={ACTION_ICON} aria-hidden />}>
        View public page
      </ButtonLink>
      {isOpen && <ExtendDeadlineButton project={project} />}
      <ListingStatusButton project={project} pendingCount={pendingCount} />
    </div>
  );
}

/**
 * Breadcrumb, category, title + status pill ("Expired" once an open listing's deadline passed), marketplace-style
 * meta line and the listing actions (find matching students, public page, extend deadline, close/reopen).
 */
export function ProjectHeader({ project, pendingCount }: ProjectHeaderProps) {
  const isOpen = project.status === 'open';
  const isExpired = isOpen && project.deadline < todayIso();
  return (
    <header className="flex flex-col gap-5">
      <Link
        to="/company"
        className="inline-flex w-fit items-center gap-1.5 rounded text-14 font-medium text-body transition-colors hover:text-navy"
      >
        <ArrowLeft strokeWidth={2} nonScalingStroke className="size-4" aria-hidden />
        Company Console
      </Link>
      <div className="flex min-w-0 flex-col gap-3">
        {project.category && <p className="text-13 font-semibold text-muted uppercase">{project.category}</p>}
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <h1 className="text-28 leading-[1.25] font-extrabold text-navy">{project.title}</h1>
          <Pill tone={isOpen ? 'success' : 'gray'}>{isOpen ? 'Open' : 'Closed'}</Pill>
          {isExpired && <Pill tone="warning">Expired</Pill>}
        </div>
      </div>
      {/* Meta and actions share a row while they fit; the actions wrap below the meta otherwise. */}
      <div className="-mt-1 flex flex-wrap items-center justify-between gap-x-6 gap-y-4">
        <ListingMeta project={project} isExpired={isExpired} />
        <ListingActions project={project} pendingCount={pendingCount} />
      </div>
    </header>
  );
}
