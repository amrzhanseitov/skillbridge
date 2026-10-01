import { BadgeCheck } from 'lucide-react';
import { useId } from 'react';
import type { VerifiedSkill } from '../../api/types';
import { ButtonLink } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { cn } from '../../lib/cn';

/** Figma bar fills cycle blue #3B82F6 → green #22C55E → amber #F59E0B. */
const BAR_COLORS = ['bg-info', 'bg-success', 'bg-warning'] as const;

function projectCountLabel(count: number): string {
  return `Verified through ${count} company ${count === 1 ? 'project' : 'projects'}`;
}

interface VerifiedSkillsCardProps {
  readonly skills: readonly VerifiedSkill[];
  readonly isOwner: boolean;
  readonly className?: string;
}

/** Left card (Figma verified-skills-card): 32px padding incl. border, 24px gaps, one 56px skill bar per verified skill. */
export function VerifiedSkillsCard({ skills, isOwner, className }: VerifiedSkillsCardProps) {
  const headingId = useId();
  return (
    <Card role="region" aria-labelledby={headingId} className={cn('flex flex-col gap-6 p-5 sm:p-[31px]', className)}>
      <h2 id={headingId} className="text-20 leading-6 font-extrabold text-navy">
        Verified Practical Skills
      </h2>
      {skills.length === 0 ? (
        <SkillsEmpty isOwner={isOwner} />
      ) : (
        <ul className="flex flex-col gap-6">
          {skills.map((skill, index) => (
            <SkillBar key={skill.name} skill={skill} colorClass={BAR_COLORS[index % BAR_COLORS.length]} />
          ))}
        </ul>
      )}
    </Card>
  );
}

function SkillBar({ skill, colorClass }: { readonly skill: VerifiedSkill; readonly colorClass: string | undefined }) {
  const percent = Math.min(100, Math.max(0, Math.round(skill.matchPercent)));
  return (
    <li className="flex flex-col gap-2">
      <div className="flex items-start justify-between gap-3">
        <span className="min-w-0 text-14 leading-[17px] font-semibold break-words text-ink">{skill.name}</span>
        <span className="shrink-0 text-12 leading-[15px] text-muted">{percent}% Match</span>
      </div>
      <span className="text-12 leading-[15px] text-muted">{projectCountLabel(skill.projectCount)}</span>
      <div
        role="progressbar"
        aria-label={`${skill.name} match`}
        aria-valuenow={percent}
        aria-valuemin={0}
        aria-valuemax={100}
        className="h-2 overflow-hidden rounded bg-line"
      >
        <div className={cn('h-full', colorClass)} style={{ width: `${percent}%` }} />
      </div>
    </li>
  );
}

function SkillsEmpty({ isOwner }: { readonly isOwner: boolean }) {
  return (
    <div className="flex flex-col items-start gap-4 rounded-lg border border-dashed border-line bg-page p-5">
      <span className="flex size-10 items-center justify-center rounded-full bg-tag text-tag-ink">
        <BadgeCheck className="size-5" aria-hidden />
      </span>
      <div className="flex flex-col gap-1.5">
        <h3 className="text-15 font-bold text-navy">No verified skills yet</h3>
        <p className="text-13 leading-[1.5] text-body">
          {isOwner
            ? 'Complete a company project — the skills confirmed in its review appear here with a match score.'
            : 'Skills appear here once companies verify this student’s project work.'}
        </p>
      </div>
      {isOwner && (
        <ButtonLink to="/projects" variant="outline" size="sm">
          Browse projects
        </ButtonLink>
      )}
    </div>
  );
}
