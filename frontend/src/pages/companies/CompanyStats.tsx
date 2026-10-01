import type { CompanyPublicStats } from '../../api/types';
import { cn } from '../../lib/cn';
import { ratingCaption } from './companyText';
import { CARD } from './layout';

interface StatProps {
  readonly label: string;
  readonly value: number;
  readonly caption?: string;
}

/** Compact stat card (like the project page's ProjectStats): 12px uppercase label, 24/800 value, optional caption. */
function Stat({ label, value, caption }: StatProps) {
  return (
    <li className={cn(CARD, 'flex flex-col gap-1.5 p-[19px]')}>
      <p className="text-12 font-semibold text-muted uppercase">{label}</p>
      <p className="flex flex-wrap items-baseline gap-x-2">
        <span className="text-24 font-extrabold text-navy tabular-nums">{value.toLocaleString('en-US')}</span>
        {caption && <span className="text-12 font-semibold text-muted">{caption}</span>}
      </p>
    </li>
  );
}

export function CompanyStats({ stats }: { readonly stats: CompanyPublicStats }) {
  return (
    <ul aria-label="Company stats" className="grid grid-cols-1 gap-4 sm:grid-cols-3">
      <Stat label="Open projects" value={stats.openProjects} />
      <Stat label="Projects completed" value={stats.projectsCompleted} caption={ratingCaption(stats.averageRatingGiven)} />
      <Stat label="Students verified" value={stats.studentsVerified} />
    </ul>
  );
}
