import { BadgeCheck } from 'lucide-react';
import type { SkillMatch } from '../../api/types';
import { cn } from '../../lib/cn';
import type { MatchAudience } from './MatchPill';

/** Tag metrics (12px/500, radius 6, padding 4×10). */
const CHIP = 'inline-flex items-center gap-1 rounded-md text-12 font-medium whitespace-nowrap';
const PADDED = 'px-2.5 py-1';

const LEVEL_CLASSES: Record<SkillMatch['level'], string> = {
  verified: cn(PADDED, 'bg-success-bg text-success-ink'),
  self_reported: cn(PADDED, 'bg-tag text-tag-ink'),
  // 1px dashed border inside the same box size as the other chips.
  missing: 'border border-dashed border-line bg-white px-[9px] py-[3px] text-muted',
};

function projects(count: number): string {
  return `${count} ${count === 1 ? 'project' : 'projects'}`;
}

/** "Verified in 3 projects · avg 4.8" (the chip's tooltip). */
export function verifiedTitle(skill: Pick<SkillMatch, 'projectCount' | 'averageRating'>): string {
  const base = `Verified in ${projects(skill.projectCount)}`;
  return skill.averageRating === null ? base : `${base} · avg ${skill.averageRating.toFixed(1)}`;
}

function srText(skill: SkillMatch, audience: MatchAudience): string {
  if (skill.level === 'verified') return `, ${verifiedTitle(skill).toLowerCase()}`;
  if (skill.level === 'self_reported') return ', self-reported';
  return audience === 'student' ? ", you don't have this skill yet" : ', missing';
}

function SkillChip({ skill, audience }: { readonly skill: SkillMatch; readonly audience: MatchAudience }) {
  const title =
    skill.level === 'verified' ? verifiedTitle(skill) : skill.level === 'self_reported' ? 'Self-reported' : 'Missing';
  return (
    <span title={title} className={cn(CHIP, LEVEL_CLASSES[skill.level])}>
      {skill.level === 'verified' && <BadgeCheck size={12} nonScalingStroke className="size-3 shrink-0" aria-hidden />}
      <span>{skill.skill}</span>
      {skill.level === 'missing' && audience === 'student' && (
        <span aria-hidden className="text-11 font-normal">
          · Not yet
        </span>
      )}
      <span className="sr-only">{srText(skill, audience)}</span>
    </span>
  );
}

interface SkillEvidenceListProps {
  /** One entry per target skill, in target order (MatchBreakdown.skills). */
  readonly skills: readonly SkillMatch[];
  /** Shows the first `max` chips and a "+N more" chip. */
  readonly max?: number;
  readonly audience?: MatchAudience;
  /** Accessible name of the list. */
  readonly label?: string;
  readonly className?: string;
}

/**
 * The "Required skills" row: verified chips (success colour + BadgeCheck, "Verified in N projects · avg 4.8"),
 * self-reported chips (tag colour) and missing chips (dashed border, muted; "Not yet" for students).
 */
export function SkillEvidenceList({
  skills,
  max,
  audience = 'company',
  label = 'Required skills',
  className,
}: SkillEvidenceListProps) {
  if (skills.length === 0) return null;
  const shown = max === undefined ? skills : skills.slice(0, max);
  const hidden = skills.length - shown.length;
  return (
    <ul aria-label={label} className={cn('flex flex-wrap gap-2', className)}>
      {shown.map((skill) => (
        <li key={skill.skill} className="flex">
          <SkillChip skill={skill} audience={audience} />
        </li>
      ))}
      {hidden > 0 && (
        <li className="flex">
          <span className={cn(CHIP, PADDED, 'bg-subtle text-body')}>+{hidden} more</span>
        </li>
      )}
    </ul>
  );
}
