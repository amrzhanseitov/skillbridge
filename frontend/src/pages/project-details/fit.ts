import type { MatchBreakdown, MatchLabel } from '../../api/types';
import type { ProgressTone } from '../../components/ui/ProgressBar';

/** "Your fit" on the project page: how many of the project's skills the student has, and how many are verified. */
export interface FitSummary {
  /** Verified or self-reported. */
  readonly have: number;
  readonly total: number;
  readonly verified: number;
  /** Self-reported or missing: completing the project would verify them. */
  readonly unverified: number;
}

export function fitSummary(match: MatchBreakdown): FitSummary {
  const total = match.skills.length;
  const verified = match.skills.filter((skill) => skill.level === 'verified').length;
  const have = match.skills.filter((skill) => skill.level !== 'missing').length;
  return { have, total, verified, unverified: total - verified };
}

/** "You have 3 of 4 skills · 2 verified". */
export function fitSentence({ have, total, verified }: FitSummary): string {
  if (have === 0) return "You don't have these skills yet";
  const base = `You have ${have} of ${total} ${total === 1 ? 'skill' : 'skills'}`;
  return verified > 0 ? `${base} · ${verified} verified` : base;
}

const TONES: Record<MatchLabel, ProgressTone> = { strong: 'success', good: 'info', partial: 'navy' };

export function fitTone(label: MatchLabel): ProgressTone {
  return TONES[label];
}
