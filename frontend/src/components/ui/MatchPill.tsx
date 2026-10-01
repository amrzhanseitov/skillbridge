import type { MatchBreakdown, MatchLabel } from '../../api/types';
import { cn } from '../../lib/cn';
import { STUDENT_MATCH_MIN } from '../../lib/limits';

export type MatchAudience = 'company' | 'student';

const TONES: Record<MatchLabel, string> = {
  strong: 'bg-success-bg text-success-ink',
  good: 'bg-info-bg text-info-ink',
  partial: 'bg-line text-body',
};

const LABELS: Record<MatchLabel, string> = { strong: 'Strong match', good: 'Good match', partial: 'Partial match' };

const SIZES = {
  sm: 'px-2 py-0.5 text-11',
  md: 'px-3 py-1.5 text-12',
} as const;

interface MatchPillProps {
  readonly match: MatchBreakdown | null | undefined;
  /** Students only see a score of 40 or more; companies see every score. */
  readonly audience?: MatchAudience;
  /** `sm` for cards, `md` (Pill metrics) next to status pills. */
  readonly size?: keyof typeof SIZES;
  readonly className?: string;
}

/** True when the pill renders for this audience (callers use it to hide related UI). */
export function isMatchVisible(match: MatchBreakdown | null | undefined, audience: MatchAudience = 'company'): boolean {
  if (!match) return false;
  return audience === 'company' || match.score >= STUDENT_MATCH_MIN;
}

/** "92% match": strong = success, good = info, partial = gray. Renders nothing without a score. */
export function MatchPill({ match, audience = 'company', size = 'md', className }: MatchPillProps) {
  if (!match || !isMatchVisible(match, audience)) return null;
  return (
    <span
      title={`${LABELS[match.label]}: ${match.score}% of the required skills`}
      className={cn(
        'inline-flex shrink-0 items-center rounded-full font-semibold whitespace-nowrap',
        TONES[match.label],
        SIZES[size],
        className,
      )}
    >
      {match.score}% match
    </span>
  );
}
