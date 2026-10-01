import { AlarmClock, Calendar, Check, DollarSign, MapPin } from 'lucide-react';
import type { ReactNode } from 'react';
import type { MatchBreakdown, ProjectSummary } from '../../api/types';
import { cn } from '../../lib/cn';
import { OUTLINE_STROKE } from '../../lib/figma';
import { formatDate, formatStipend, formatWeeks, formatWorkFormat } from '../../lib/format';
import { Tag, VerifiedTag } from './Badges';
import { ButtonLink } from './Button';
import { Card } from './Card';
import { isMatchVisible, MatchPill } from './MatchPill';

/** Cards show the first three skills (Figma). */
const CARD_SKILL_COUNT = 3;

/** Figma icons keep a 2px stroke at 14px (lucide would scale it down to ~1.2px). */
const ICON_PROPS = { size: 14, nonScalingStroke: true, 'aria-hidden': true } as const;
const ICON = 'shrink-0';
/** Meta rows: space-between; wraps on narrow cards (e.g. 3 columns at 1024px) instead of overflowing. */
const META_ROW = 'flex flex-wrap items-center justify-between gap-x-4 gap-y-2';

interface MetaItemProps {
  readonly icon: ReactNode;
  readonly children: ReactNode;
  /** Text colour and weight; defaults to 13/400 slate. */
  readonly tone?: string;
}

function MetaItem({ icon, children, tone = 'text-body' }: MetaItemProps) {
  return (
    <span className={cn('flex items-center gap-1.5 text-13 whitespace-nowrap', tone)}>
      {icon}
      {children}
    </span>
  );
}

/** Project skills the signed-in student already has (verified or self-reported), from the per-card match. */
function ownedSkills(match: MatchBreakdown | null | undefined): ReadonlySet<string> {
  const owned = (match?.skills ?? []).filter((skill) => skill.level !== 'missing');
  return new Set(owned.map((skill) => skill.skill.toLowerCase()));
}

function SkillTags({ skills, owned }: { readonly skills: readonly string[]; readonly owned: ReadonlySet<string> }) {
  return (
    <ul className="flex flex-wrap gap-2" aria-label="Skills">
      {skills.map((skill) => {
        const has = owned.has(skill.toLowerCase());
        return (
          <li key={skill} className="flex">
            <Tag>
              {has && <Check size={12} nonScalingStroke className="-ml-0.5 size-3 shrink-0 text-success-ink" aria-hidden />}
              <span>{skill}</span>
              {has && <span className="sr-only">, you have this skill</span>}
            </Tag>
          </li>
        );
      })}
    </ul>
  );
}

/** Duration · format, then stipend · deadline. */
function ProjectMeta({ project }: { readonly project: ProjectSummary }) {
  // Same rule as formatStipend: only a paid project with a stipend shows the green amount.
  const paid = Boolean(project.isPaid && project.stipendUsd);
  return (
    <div className="flex flex-col gap-2.5">
      <div className={META_ROW}>
        <MetaItem icon={<Calendar {...ICON_PROPS} className={ICON} />}>{formatWeeks(project.durationWeeks)}</MetaItem>
        <MetaItem icon={<MapPin {...ICON_PROPS} className={ICON} />}>
          {formatWorkFormat(project.workFormat, project.location)}
        </MetaItem>
      </div>
      <div className={META_ROW}>
        <MetaItem
          tone={paid ? 'font-semibold text-success' : 'text-body'}
          icon={<DollarSign {...ICON_PROPS} className={cn(ICON, paid ? 'text-success' : 'text-muted')} />}
        >
          {formatStipend(project.isPaid, project.stipendUsd)}
        </MetaItem>
        <MetaItem icon={<AlarmClock {...ICON_PROPS} className={cn(ICON, 'text-danger')} />}>
          Deadline: {formatDate(project.deadline)}
        </MetaItem>
      </div>
    </div>
  );
}

/**
 * Figma project-card: white, 1px border, radius 12, card shadow, padding 24 (23 + 1px border), gap 16.
 * The CTA follows the content (not pinned to the bottom); cards in a grid row still share the row height.
 * v0.0.2: for a signed-in student (`project.match` is present) it shows the match chip from 40% and a check mark
 * on the skills the student already has.
 */
export function ProjectCard({ project }: { readonly project: ProjectSummary }) {
  const skills = project.skills.slice(0, CARD_SKILL_COUNT);
  const owned = ownedSkills(project.match);
  return (
    <Card className="flex h-full flex-col gap-4 p-[23px]">
      <div className="flex flex-col gap-2">
        <div className="flex min-w-0 items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-1.5">
            <span className="truncate text-14 font-medium text-body">{project.company.name}</span>
            {project.company.isVerified && <VerifiedTag className="shrink-0" />}
          </div>
          {isMatchVisible(project.match, 'student') && <MatchPill match={project.match} audience="student" size="sm" />}
        </div>
        <h3 className="line-clamp-3 text-18 font-bold text-navy">{project.title}</h3>
      </div>
      {skills.length > 0 && <SkillTags skills={skills} owned={owned} />}
      <div className="h-px shrink-0 bg-line" aria-hidden />
      <ProjectMeta project={project} />
      <ButtonLink
        to={`/projects/${project.id}`}
        variant="outline"
        size="md"
        fullWidth
        className={OUTLINE_STROKE}
        aria-label={`View Project: ${project.title}`}
      >
        View Project
      </ButtonLink>
    </Card>
  );
}
