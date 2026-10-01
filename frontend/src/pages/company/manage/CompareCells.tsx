import { BadgeCheck, CircleCheck, CircleDashed, Star, type LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router';
import type { MatchBreakdown, RankedApplicant, SkillEvidenceLevel, SkillMatch } from '../../../api/types';
import { Avatar } from '../../../components/ui/Avatar';
import { ClampedText } from '../../../components/ui/ClampedText';
import { DueDateLabel } from '../../../components/ui/DueDateLabel';
import { verifiedTitle } from '../../../components/ui/SkillEvidenceList';
import { cn } from '../../../lib/cn';
import { ApplicantDecision } from '../shared/ApplicantDecision';
import { ApplicantStatusPill } from './ApplicantSignals';

/** Cells of the Compare applicants table. */

/**
 * Below `lg` the table scrolls sideways edge to edge inside the modal, so the first and last columns carry the
 * modal's 24px gutter themselves (a scroll container's own padding would let cells show beside the pinned column).
 */
export const FIRST_COLUMN = 'pl-6 lg:pl-0';
export const LAST_COLUMN = 'last:pr-6 lg:last:pr-3';
const CELL = cn('border-t border-line px-3 py-2.5 align-top text-13 leading-[1.5] text-body', LAST_COLUMN);
/** The criterion column stays in view while the table scrolls sideways on phones. */
export const ROW_HEADER = cn(
  'sticky left-0 z-[1] border-t border-line bg-white py-2.5 pr-3 text-left align-top text-13 leading-[1.4] font-semibold break-words text-navy',
  FIRST_COLUMN,
);
/** Header cells stay on top while the modal body scrolls (from `lg`, where the table never scrolls sideways). */
export const HEAD_CELL = 'bg-white lg:sticky lg:top-0 lg:z-[2]';

export function Muted({ children }: { readonly children: ReactNode }) {
  return <span className="text-muted">{children}</span>;
}

/** A value cell; the best value of a ranked row gets `bg-success-bg` and says so to screen readers. */
export function CompareCell({ best = false, children }: { readonly best?: boolean; readonly children: ReactNode }) {
  return (
    <td className={cn(CELL, best && 'bg-success-bg')}>
      {children}
      {best && <span className="sr-only">Best in this row</span>}
    </td>
  );
}

/** Column header: who the applicant is, linking to their passport. */
export function ApplicantColumnHeader({ applicant }: { readonly applicant: RankedApplicant }) {
  const { student } = applicant;
  return (
    <th scope="col" className={cn(HEAD_CELL, 'px-3 pb-3 text-left align-top font-normal', LAST_COLUMN)}>
      <div className="flex items-start gap-2.5">
        <span aria-hidden className="shrink-0">
          <Avatar name={student.fullName} src={student.avatarUrl} size={32} />
        </span>
        <div className="flex min-w-0 flex-col items-start gap-1.5">
          <Link
            to={`/students/${encodeURIComponent(student.id)}/passport`}
            className="text-14 leading-[1.3] font-bold break-words text-navy hover:underline"
          >
            {student.fullName}
          </Link>
          <ApplicantStatusPill applicant={applicant} />
        </div>
      </div>
    </th>
  );
}

const LEVEL_ICONS: Record<SkillEvidenceLevel, { readonly Icon: LucideIcon; readonly className: string }> = {
  verified: { Icon: BadgeCheck, className: 'text-success-ink' },
  self_reported: { Icon: CircleCheck, className: 'text-tag-ink' },
  missing: { Icon: CircleDashed, className: 'text-muted' },
};

/** The icon of a skill level (the legend and the skill cells share it). */
export function SkillLevelIcon({ level }: { readonly level: SkillEvidenceLevel }) {
  const { Icon, className } = LEVEL_ICONS[level];
  return <Icon strokeWidth={2} nonScalingStroke className={cn('size-[18px] shrink-0', className)} aria-hidden />;
}

function skillLabel(skill: SkillMatch): string {
  if (skill.level === 'verified') return verifiedTitle(skill);
  return skill.level === 'self_reported' ? 'Self-reported' : 'Missing';
}

/** Icon only on screen (with a tooltip); the level is spelled out for screen readers. */
export function SkillLevelValue({ skill }: { readonly skill: SkillMatch }) {
  const label = skillLabel(skill);
  return (
    <span title={label} className="inline-flex">
      <SkillLevelIcon level={skill.level} />
      <span className="sr-only">{label}</span>
    </span>
  );
}

export function MatchValue({ match }: { readonly match: MatchBreakdown | null }) {
  if (!match) return <Muted>No score</Muted>;
  return <span className="font-bold text-navy tabular-nums">{match.score}% match</span>;
}

export function RatingValue({ rating }: { readonly rating: number | null }) {
  if (rating === null) return <Muted>No reviews yet</Muted>;
  return (
    <span className="inline-flex items-center gap-1 font-semibold text-ink tabular-nums">
      <Star strokeWidth={2} nonScalingStroke className="size-3.5 fill-warning text-warning" aria-hidden />
      {rating.toFixed(1)}
      <span className="font-normal text-muted">/ 5</span>
    </span>
  );
}

export function CountValue({ count }: { readonly count: number }) {
  return count === 0 ? <Muted>None yet</Muted> : <span className="font-semibold text-ink tabular-nums">{count}</span>;
}

export function MotivationValue({ motivation }: { readonly motivation: string }) {
  const text = motivation.trim();
  return text ? <ClampedText text={text} /> : <Muted>No motivation written</Muted>;
}

/** Accept / Decline for a new application (the same mutations as the card); the work state once it started. */
export function DecisionValue({ applicant }: { readonly applicant: RankedApplicant }) {
  // `inline` + column: full-width buttons at their natural height (`stretch` grows them along the row instead).
  if (applicant.status === 'applied') return <ApplicantDecision applicant={applicant} layout="inline" className="flex-col" />;
  return (
    <div className="flex flex-col gap-1.5">
      <span className="inline-flex items-center gap-1.5 text-13 font-semibold text-success-ink">
        <CircleCheck strokeWidth={2} nonScalingStroke className="size-4 shrink-0" aria-hidden />
        Accepted
      </span>
      {applicant.dueDate && <DueDateLabel dueDate={applicant.dueDate} />}
    </div>
  );
}
