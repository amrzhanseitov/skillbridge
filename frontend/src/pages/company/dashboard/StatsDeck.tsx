import type { CompanyDashboard } from '../../../api/types';
import { Card } from '../../../components/ui/Card';

type StatKey = keyof CompanyDashboard['stats'];

const STATS: ReadonlyArray<{ readonly key: StatKey; readonly label: string }> = [
  { key: 'activeListings', label: 'Active Project Listings' },
  { key: 'totalApplications', label: 'Total Received Applications' },
  { key: 'completedVerifications', label: 'Completed Verification Submissions' },
];

interface StatsDeckProps {
  readonly stats: CompanyDashboard['stats'];
}

/**
 * Three stat cards (Figma stats-deck: 24px gap, 24px padding incl. the 1px stroke → p-[23px] in CSS,
 * 13/600 uppercase muted label, 32/800 navy value). The spec's "50%" letter spacing renders as ~0 in Figma, so no tracking is applied.
 */
export function StatsDeck({ stats }: StatsDeckProps) {
  return (
    <dl className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
      {STATS.map(({ key, label }) => (
        <Card key={key} className="flex flex-col gap-2 p-[23px]">
          <dt className="text-13 font-semibold text-muted uppercase">{label}</dt>
          <dd className="text-32 font-extrabold text-navy tabular-nums">{stats[key].toLocaleString('en-US')}</dd>
        </Card>
      ))}
    </dl>
  );
}
