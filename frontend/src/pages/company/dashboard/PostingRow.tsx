import { Link } from 'react-router';
import type { CompanyProjectRow } from '../../../api/types';
import { cn } from '../../../lib/cn';
import { formatDate } from '../../../lib/format';
import { ExtendDeadlineButton } from '../shared/ExtendDeadlineButton';
import { Pill } from '../shared/Pill';

function applicantsLabel(count: number): string {
  return `${count} ${count === 1 ? 'Applicant' : 'Applicants'}`;
}

function statusLabel(project: CompanyProjectRow): string {
  if (project.status === 'closed') return 'Closed';
  return project.isExpired ? 'Expired' : 'Active';
}

interface PostingRowProps {
  readonly project: CompanyProjectRow;
  readonly isLast: boolean;
}

/**
 * One listing row (Figma listing-row: 14px vertical padding with the 1px divider inside the 64px row,
 * 400px meta column, 24px gap between the applicant count and the pills). Rows only go horizontal when the
 * card is at least 576px wide (container query), so narrow split layouts stack instead of squeezing the title.
 * The Figma pill copy "Applied" is a mistake in the file; the gray pill reads "Active" (or "Closed"), and
 * "Expired" once an open listing's deadline passed, with an "Extend deadline" action next to the row link.
 */
export function PostingRow({ project, isLast }: PostingRowProps) {
  const isOpen = project.status === 'open';
  return (
    <li
      className={cn(
        'flex flex-col gap-3 pt-3.5 @xl:flex-row @xl:items-center @xl:gap-4',
        isLast ? 'pb-3.5' : 'border-b border-line pb-[13px]',
      )}
    >
      <Link
        to={`/company/projects/${encodeURIComponent(project.id)}`}
        className="group flex min-w-0 flex-1 flex-col gap-3 rounded-sm @xl:flex-row @xl:items-center @xl:justify-between @xl:gap-6"
      >
        <span className="flex min-w-0 flex-col gap-1 @xl:w-[400px] @xl:shrink">
          <span className="text-14 font-semibold text-ink group-hover:text-navy group-hover:underline">
            {project.title}
          </span>
          <span className={cn('text-12', project.isExpired ? 'font-medium text-warning-ink' : 'text-muted')}>
            Deadline: {formatDate(project.deadline)}
          </span>
        </span>
        <span className="flex shrink-0 flex-wrap items-center gap-x-6 gap-y-2">
          <span className="text-13 text-body">{applicantsLabel(project.applicantCount)}</span>
          <span className="flex flex-wrap items-center gap-2">
            {project.submittedCount > 0 && <Pill tone="warning">{project.submittedCount} to review</Pill>}
            {isOpen && project.pendingCount > 0 && <Pill tone="info">{project.pendingCount} new</Pill>}
            <Pill>{statusLabel(project)}</Pill>
          </span>
        </span>
      </Link>
      {project.isExpired && <ExtendDeadlineButton project={project} size="xs" className="self-start @xl:self-center" />}
    </li>
  );
}
