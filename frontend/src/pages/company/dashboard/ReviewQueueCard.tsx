import { BadgeCheck } from 'lucide-react';
import { Link } from 'react-router';
import type { CompanyApplicant } from '../../../api/types';
import { Avatar } from '../../../components/ui/Avatar';
import { ButtonLink } from '../../../components/ui/Button';
import { Card } from '../../../components/ui/Card';
import { formatRelativeTime } from '../../../lib/format';

function QueueItem({ applicant }: { readonly applicant: CompanyApplicant }) {
  const { student, project, submission } = applicant;
  const verb = applicant.revisionCount > 0 ? 'Resubmitted' : 'Submitted';
  return (
    <li className="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
      <Avatar name={student.fullName} src={student.avatarUrl} size={36} />
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <Link
          to={`/students/${encodeURIComponent(student.id)}/passport`}
          className="truncate text-14 font-bold text-navy hover:underline"
        >
          {student.fullName}
        </Link>
        <span className="truncate text-12 text-muted">
          {verb} {formatRelativeTime(submission?.submittedAt ?? applicant.updatedAt)} · {project.title}
        </span>
      </div>
      <ButtonLink
        to={`/company/projects/${encodeURIComponent(project.id)}#applicants-submitted`}
        size="xs"
        variant="secondary"
        aria-label={`Review ${student.fullName}'s work`}
      >
        Review
      </ButtonLink>
    </li>
  );
}

/**
 * "Needs review": submitted work across all listings, oldest first (max 5). Hidden when there is nothing to review,
 * so the Figma console layout is unchanged for most companies.
 */
export function ReviewQueueCard({ queue }: { readonly queue: readonly CompanyApplicant[] }) {
  if (queue.length === 0) return null;
  return (
    <Card className="flex w-full flex-col gap-4 p-[23px]">
      <div className="flex items-center gap-2.5">
        <BadgeCheck strokeWidth={2} nonScalingStroke className="size-5 text-warning" aria-hidden />
        <h2 className="text-18 font-bold text-navy">Needs review</h2>
        <span className="rounded-full bg-warning-bg px-2.5 py-0.5 text-12 font-semibold text-warning-ink tabular-nums">
          {queue.length}
        </span>
      </div>
      <p className="-mt-2 text-13 text-body">Submitted work waiting for your review, oldest first.</p>
      <ul className="flex flex-col divide-y divide-line">
        {queue.map((applicant) => (
          <QueueItem key={applicant.id} applicant={applicant} />
        ))}
      </ul>
    </Card>
  );
}
