import type { ProjectDetails } from '../../api/types';
import { cn } from '../../lib/cn';
import { formatDate, formatStipend, formatWeeks } from '../../lib/format';
import { ApplyPanel } from './ApplyPanel';
import { DETAILS_CARD } from './layout';

interface StatRowProps {
  readonly label: string;
  readonly value: string;
  /** Figma value colours: navy (duration), green #22C55E (stipend), red #EF4444 (deadline). */
  readonly tone: string;
}

function StatRow({ label, value, tone }: StatRowProps) {
  return (
    <div className="flex items-center justify-between gap-4">
      <dt className="text-14 text-body">{label}</dt>
      <dd className={cn('text-right text-14 font-semibold', tone)}>{value}</dd>
    </div>
  );
}

/** Figma stats-card: padding 28, gap 20 — duration / stipend / deadline, divider, apply action. */
export function ProjectStatsCard({ project }: { readonly project: ProjectDetails }) {
  const paid = Boolean(project.isPaid && project.stipendUsd);
  return (
    <section aria-label="Project summary" className={cn(DETAILS_CARD, 'flex flex-col gap-5 p-[23px] sm:p-[27px]')}>
      <dl className="flex flex-col gap-5">
        <StatRow label="Duration" value={formatWeeks(project.durationWeeks)} tone="text-navy" />
        <StatRow
          label="Stipend"
          value={formatStipend(project.isPaid, project.stipendUsd)}
          tone={paid ? 'text-success' : 'text-body'}
        />
        <StatRow label="Deadline" value={formatDate(project.deadline)} tone="text-danger" />
      </dl>
      <div className="h-px bg-line" aria-hidden />
      <ApplyPanel project={project} />
    </section>
  );
}
