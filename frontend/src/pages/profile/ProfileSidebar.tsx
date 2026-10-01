import { Award, CircleCheck, Star } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router';
import type { ProfileCompletion, ProfileStats } from '../../api/types';
import { ButtonLink } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { cn } from '../../lib/cn';
import { formatRating } from '../../lib/format';
import { completionTipPath } from './profileLinks';

function MetricRow({ label, children }: { readonly label: string; readonly children: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4">
      <dt className="text-14 text-body">{label}</dt>
      <dd className="flex items-center">{children}</dd>
    </div>
  );
}

function ValueBadge({ value, tone }: { readonly value: number; readonly tone: 'navy' | 'green' }) {
  return (
    <span
      className={cn(
        'inline-flex min-w-[30px] justify-center rounded-md px-2.5 py-1 text-14 font-bold text-white',
        tone === 'navy' ? 'bg-navy' : 'bg-success',
      )}
    >
      {value}
    </span>
  );
}

interface ProfileStatsCardProps {
  readonly stats: ProfileStats;
  readonly passportTo: string;
}

export function ProfileStatsCard({ stats, passportTo }: ProfileStatsCardProps) {
  return (
    <Card className="flex flex-col gap-6 p-6 sm:p-7">
      <h2 className="text-16 font-bold text-navy">Profile Statistics</h2>
      <dl className="flex flex-col gap-4">
        <MetricRow label="Completed Projects">
          <ValueBadge value={stats.completedProjects} tone="navy" />
        </MetricRow>
        <MetricRow label="Verified Practical Skills">
          <ValueBadge value={stats.verifiedSkills} tone="green" />
        </MetricRow>
        <MetricRow label="Company Reviews Rating">
          {stats.averageRating === null ? (
            <span className="text-14 font-bold text-muted" aria-label="No reviews yet">
              —
            </span>
          ) : (
            <span className="flex items-center gap-1">
              <Star nonScalingStroke className="size-3.5 text-warning" aria-hidden />
              <span className="text-14 font-bold text-navy">{formatRating(stats.averageRating)}</span>
            </span>
          )}
        </MetricRow>
      </dl>
      {/* Figma: 14/700 label; `!` because the shared button base class is font-semibold. */}
      <ButtonLink
        to={passportTo}
        size="lg"
        fullWidth
        icon={<Award nonScalingStroke className="size-4" aria-hidden />}
        className="font-bold!"
      >
        View Skill Passport
      </ButtonLink>
    </Card>
  );
}

function ProgressBar({ percent }: { readonly percent: number }) {
  const value = Math.min(100, Math.max(0, Math.round(percent)));
  return (
    <div
      role="progressbar"
      aria-label="Profile completion"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={value}
      className="h-2 w-full overflow-hidden rounded-full bg-subtle"
    >
      <div className="h-full rounded-full bg-navy transition-[width] duration-500" style={{ width: `${value}%` }} />
    </div>
  );
}

export function ProfileCompletionCard({ completion }: { readonly completion: ProfileCompletion }) {
  const complete = completion.percent >= 100 || completion.missing.length === 0;
  return (
    <Card className="flex flex-col gap-5 p-6 sm:p-7">
      <div className="flex items-center justify-between gap-4">
        <h2 className="text-15 font-bold text-navy">Profile Completion</h2>
        <span className="text-14 font-bold text-navy">{completion.percent}%</span>
      </div>
      <ProgressBar percent={completion.percent} />
      {complete ? (
        <div className="flex items-start gap-2.5 border-t border-line pt-4">
          <CircleCheck nonScalingStroke className="mt-px size-4 shrink-0 text-success" aria-hidden />
          <p className="text-13 leading-[1.5] text-body">
            <span className="font-semibold text-navy">Your profile is complete.</span> Companies can see everything
            they need to invite you to projects.
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-3 border-t border-line pt-4">
          <p className="text-13 font-semibold text-body">Remaining to reach 100%:</p>
          <ul className="flex flex-col gap-3">
            {completion.missing.map((tip) => (
              <li key={tip} className="flex items-center gap-2">
                <span aria-hidden className="size-1.5 shrink-0 rounded-full bg-tag-ink" />
                <Link
                  to={completionTipPath(tip)}
                  className="text-13 text-body underline-offset-2 hover:text-navy hover:underline"
                >
                  {tip}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
    </Card>
  );
}
