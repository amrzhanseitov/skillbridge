import type { CompanyApplicant } from '../../../api/types';
import { Card } from '../../../components/ui/Card';
import { cn } from '../../../lib/cn';
import { countApplicants } from './applicantGrouping';

type CaptionTone = 'info' | 'warning' | 'muted';

const CAPTION_TONES: Record<CaptionTone, string> = {
  info: 'text-info-ink',
  warning: 'text-warning-ink',
  muted: 'text-muted',
};

interface StatProps {
  readonly label: string;
  readonly value: number;
  readonly caption?: string;
  readonly tone?: CaptionTone;
}

/** Compact version of the console stat card: 12px uppercase label, 24/800 value, optional caption. */
function Stat({ label, value, caption, tone = 'muted' }: StatProps) {
  return (
    <Card className="flex flex-col gap-1.5 p-[19px]">
      <dt className="text-12 font-semibold text-muted uppercase">{label}</dt>
      <dd className="flex flex-wrap items-baseline gap-x-2">
        <span className="text-24 font-extrabold text-navy tabular-nums">{value}</span>
        {caption && <span className={cn('text-12 font-semibold', CAPTION_TONES[tone])}>{caption}</span>}
      </dd>
    </Card>
  );
}

interface ProjectStatsProps {
  readonly applicants: readonly CompanyApplicant[];
}

export function ProjectStats({ applicants }: ProjectStatsProps) {
  const counts = countApplicants(applicants);
  return (
    <dl className="grid grid-cols-1 gap-4 sm:grid-cols-3">
      <Stat label="Applicants" value={counts.total} caption={counts.pending ? `${counts.pending} new` : undefined} tone="info" />
      <Stat
        label="In progress"
        value={counts.working}
        caption={counts.awaitingReview ? `${counts.awaitingReview} awaiting review` : undefined}
        tone="warning"
      />
      <Stat
        label="Verified"
        value={counts.completed}
        caption={counts.averageRating === null ? undefined : `★ ${counts.averageRating.toFixed(1)} average rating`}
      />
    </dl>
  );
}
