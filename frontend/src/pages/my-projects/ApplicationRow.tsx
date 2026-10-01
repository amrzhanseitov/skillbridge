import { type ReactNode, useId } from 'react';
import { Link } from 'react-router';
import type { MyApplication } from '../../api/types';
import { StatusPill, VerifiedTag } from '../../components/ui/Badges';
import { DueDateLabel } from '../../components/ui/DueDateLabel';
import { cn } from '../../lib/cn';
import { formatDate, formatShortDate } from '../../lib/format';
import { TimelineButton } from '../timeline/widgets';
import { CertificateLink } from '../verify/widgets';
import { RowActions, type RowDialog } from './RowActions';
import { RowNotices } from './RowNotices';
import { dueDateOf, type ExitLabel, exitLabel } from './rowState';

export type { RowDialog } from './RowActions';

interface ApplicationRowProps {
  readonly application: MyApplication;
  readonly onOpenDialog: (dialog: RowDialog, application: MyApplication) => void;
}

/**
 * One application: title + company on the left; a right-aligned group (DEADLINE / DUE column 150px, status pill,
 * actions) with 48px gaps. Rows are exactly 84px as in Figma (20px padding incl. the 1px divider, text boxes rounded
 * to Figma's 19/17/15px line heights so long lists do not drift); stacked on small screens. A change request or
 * company feedback adds a note below the row.
 */
export function ApplicationRow({ application, onOpenDialog }: ApplicationRowProps) {
  const titleId = useId();
  const { project } = application;
  return (
    <li className="flex flex-col gap-4 border-b border-line pt-5 pb-[19px] last:border-b-0 last:pb-5">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between lg:gap-6">
        <div className="flex min-w-0 flex-col gap-2 lg:max-w-[600px] lg:flex-1">
          <h2 id={titleId} className="text-16 leading-[19px] font-bold text-navy">
            <Link to={`/projects/${project.id}`} className="hover:underline">
              {project.title}
            </Link>
          </h2>
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-14 leading-[17px] font-medium text-body">{project.company.name}</span>
            {project.company.isVerified && <VerifiedTag />}
            {application.source === 'invitation' && <InvitedTag />}
            <RowLinks application={application} />
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-x-6 gap-y-3 sm:gap-x-12 lg:shrink-0 lg:flex-nowrap">
          <DateColumn application={application} />
          <RowStatus application={application} />
          <RowActions application={application} describedBy={titleId} onOpenDialog={onOpenDialog} />
        </div>
      </div>
      <RowNotices application={application} />
    </li>
  );
}

/** "· Activity" (timeline modal) on every row and "· View certificate" once the work has been reviewed. */
function RowLinks({ application }: { readonly application: MyApplication }) {
  const code = application.status === 'completed' ? (application.review?.certificateCode ?? '') : '';
  return (
    <>
      <Dotted>
        <TimelineButton applicationId={application.id} title={application.project.title} variant="link" />
      </Dotted>
      {code && (
        <Dotted>
          <CertificateLink code={code} />
        </Dotted>
      )}
    </>
  );
}

/** "· {link}" kept together, so a wrapped line never ends with a dangling separator. */
function Dotted({ children }: { readonly children: ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span aria-hidden className="px-0.5 text-14 leading-[17px] text-muted">
        ·
      </span>
      {children}
    </span>
  );
}

/** "DUE Oct 12 · 9 days left" while the work is in progress; otherwise the listing deadline (or completion date). */
function DateColumn({ application }: { readonly application: MyApplication }) {
  const dueDate = dueDateOf(application);
  return (
    <div className="flex flex-col gap-0.5 sm:min-w-[150px]">
      <span className="text-12 leading-[15px] text-muted uppercase">{dueDate ? 'Due' : 'Deadline'}</span>
      {dueDate ? (
        // The column value is 14px like the deadline next to it (DueDateLabel defaults to 13px).
        <span className="flex [&>span]:text-14">
          <DueDateLabel dueDate={dueDate} compact showIcon={false} />
        </span>
      ) : (
        <DateValue application={application} />
      )}
    </div>
  );
}

/** Project deadline, or "Completed Oct 01" (review date) once the work has been reviewed. */
function DateValue({ application }: { readonly application: MyApplication }) {
  const completedAt = application.status === 'completed' ? (application.review?.createdAt ?? application.updatedAt) : null;
  return (
    <time dateTime={completedAt ?? application.project.deadline} className="text-14 leading-[17px] font-medium text-body">
      {completedAt ? `Completed ${formatShortDate(completedAt)}` : formatDate(application.project.deadline)}
    </time>
  );
}

/** "INVITED" (the work started from an invitation): the VerifiedTag metrics in the info colours. */
function InvitedTag() {
  return (
    <span className="inline-flex items-center rounded bg-info-bg px-1.5 py-0.5 text-10 font-semibold text-info-ink uppercase">
      Invited
    </span>
  );
}

const EXIT_PILL_COLORS: Record<ExitLabel, string> = {
  Ended: 'bg-danger-bg text-danger-ink',
  Left: 'bg-subtle text-muted',
};

/** The status pill; exits after the work started read "Ended" / "Left" (same metrics and colours as StatusPill). */
function RowStatus({ application }: { readonly application: MyApplication }) {
  const exit = exitLabel(application);
  if (!exit) return <StatusPill status={application.status} />;
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full px-3 py-1.5 text-12 font-semibold whitespace-nowrap',
        EXIT_PILL_COLORS[exit],
      )}
    >
      {exit}
    </span>
  );
}

/** Grey placeholder shaped like a row, shown while the list loads. */
export function ApplicationRowSkeleton() {
  return (
    <li
      aria-hidden
      className="flex animate-pulse flex-col gap-4 border-b border-line pt-5 pb-[19px] last:border-b-0 last:pb-5 lg:flex-row lg:items-center lg:justify-between"
    >
      <div className="flex flex-col gap-2 py-0.5">
        <span className="h-4 w-[min(360px,70vw)] rounded bg-subtle" />
        <span className="h-3.5 w-36 rounded bg-subtle" />
      </div>
      <div className="flex items-center gap-6 sm:gap-12">
        <div className="flex flex-col gap-1.5 sm:w-[150px]">
          <span className="h-3 w-16 rounded bg-subtle" />
          <span className="h-3.5 w-24 rounded bg-subtle" />
        </div>
        <span className="h-[27px] w-20 rounded-full bg-subtle" />
        <span className="hidden h-8 w-32 rounded-md bg-subtle sm:block" />
      </div>
    </li>
  );
}
