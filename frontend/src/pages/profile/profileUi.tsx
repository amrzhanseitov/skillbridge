import { Check, Star } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '../../lib/cn';
import { formatRating } from '../../lib/format';

/** Card section title: 18/700 navy (About Me, Education, Skills, Verified Practical Skills). */
export function CardTitle({ id, children }: { readonly id?: string; readonly children: ReactNode }) {
  return (
    <h2 id={id} className="text-18 font-bold text-navy">
      {children}
    </h2>
  );
}

/** Profile skill tag: 13/500 #2B3D5E on #F1F5F9, radius 6, padding 6×12 (Figma student-profile). */
export function SkillChip({ children }: { readonly children: ReactNode }) {
  return (
    <span className="inline-flex items-center rounded-md bg-subtle px-3 py-1.5 text-13 font-medium whitespace-nowrap text-tag-ink">
      {children}
    </span>
  );
}

interface SkillChipListProps {
  readonly skills: readonly string[];
  readonly label?: string;
  readonly className?: string;
}

export function SkillChipList({ skills, label = 'Skills', className }: SkillChipListProps) {
  return (
    <ul className={cn('flex flex-wrap gap-2', className)} aria-label={label}>
      {skills.map((skill) => (
        <li key={skill} className="flex">
          <SkillChip>{skill}</SkillChip>
        </li>
      ))}
    </ul>
  );
}

/** "✓ VERIFIED": 11/700 uppercase green on #DCFCE7, radius 6, padding 4×8, 12px check. */
export function VerifiedBadge() {
  return (
    <span className="inline-flex shrink-0 items-center gap-1 rounded-md bg-success-bg px-2 py-1 text-11 font-bold text-success-ink uppercase">
      <Check nonScalingStroke className="size-3" aria-hidden />
      Verified
    </span>
  );
}

/** Star + "4.8 / 5.0" on a soft amber badge (company review rating). */
export function RatingBadge({ rating }: { readonly rating: number }) {
  return (
    <span
      className="inline-flex shrink-0 items-center gap-1 rounded-md bg-warning-bg px-2 py-1 text-13 font-bold text-warning-ink"
      aria-label={`Rated ${rating.toFixed(1)} out of 5`}
    >
      <Star nonScalingStroke className="size-3.5 fill-current" aria-hidden />
      {formatRating(rating)}
    </span>
  );
}

interface EmptyPromptProps {
  readonly title: string;
  readonly description?: ReactNode;
  readonly action?: ReactNode;
  readonly icon?: ReactNode;
}

/** Compact dashed placeholder used for empty profile sections. */
export function EmptyPrompt({ title, description, action, icon }: EmptyPromptProps) {
  return (
    <div className="flex flex-col items-start gap-4 rounded-[10px] border border-dashed border-line bg-page px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-start gap-3">
        {icon && (
          <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg bg-white text-tag-ink ring-1 ring-line">
            {icon}
          </span>
        )}
        <div className="flex flex-col gap-1">
          <p className="text-14 font-semibold text-navy">{title}</p>
          {description && <p className="text-13 leading-[1.5] text-body">{description}</p>}
        </div>
      </div>
      {action}
    </div>
  );
}
