import { Award, Search } from 'lucide-react';
import type { VerifiedSkill } from '../../api/types';
import { ButtonLink } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { pluralize } from './profileFormat';
import { CardTitle, EmptyPrompt, VerifiedBadge } from './profileUi';

/** Figma shows the three strongest skills; the full list lives in the Skill Passport. */
const VISIBLE_SKILLS = 3;

interface VerifiedSkillsCardProps {
  readonly skills: readonly VerifiedSkill[];
  readonly isOwner: boolean;
}

function VerifiedSkillRow({ skill }: { readonly skill: VerifiedSkill }) {
  return (
    <li className="flex flex-col items-start gap-2 rounded-[10px] bg-page p-4 shadow-[inset_0_0_0_1px_var(--color-line)] sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-center gap-3">
        <VerifiedBadge />
        <span className="text-15 font-semibold text-navy">{skill.name}</span>
      </div>
      <span className="text-14 font-medium text-body">
        Verified by {pluralize(skill.projectCount, 'company project')}
      </span>
    </li>
  );
}

export function VerifiedSkillsCard({ skills, isOwner }: VerifiedSkillsCardProps) {
  const visible = skills.slice(0, VISIBLE_SKILLS);
  return (
    <Card className="flex flex-col gap-5 p-6 sm:p-8">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
        <CardTitle>Verified Practical Skills</CardTitle>
        {skills.length > 0 && (
          <p className="text-13 font-semibold text-success-ink">
            {pluralize(skills.length, 'skill')} verified by industry partners
          </p>
        )}
      </div>
      {visible.length > 0 ? (
        <ul className="flex flex-col gap-3">
          {visible.map((skill) => (
            <VerifiedSkillRow key={skill.name} skill={skill} />
          ))}
        </ul>
      ) : isOwner ? (
        <EmptyPrompt
          icon={<Award nonScalingStroke className="size-4" aria-hidden />}
          title="Complete a project to earn verified skills"
          description="When a company reviews your work, the skills it verifies appear here."
          action={
            <ButtonLink
              to="/projects"
              variant="outline"
              size="sm"
              icon={<Search nonScalingStroke className="size-3.5" aria-hidden />}
            >
              Browse projects
            </ButtonLink>
          }
        />
      ) : (
        <EmptyPrompt
          icon={<Award nonScalingStroke className="size-4" aria-hidden />}
          title="No verified skills yet"
          description="Skills appear here after a company reviews a completed project."
        />
      )}
    </Card>
  );
}
