import { CircleCheckBig } from 'lucide-react';
import { toggleSkill } from './reviewForm';

interface SkillChecklistProps {
  readonly skills: readonly string[];
  readonly selected: readonly string[];
  readonly onChange: (selected: readonly string[]) => void;
  readonly labelledBy: string;
  readonly error?: string;
  /** Replaces the "no skills selected" warning (e.g. the low-rating hint). */
  readonly note?: string;
}

/** Checkboxes drawn like the Figma checklist mark (18px, radius 4, green when checked). */
export function SkillChecklist({ skills, selected, onChange, labelledBy, error, note }: SkillChecklistProps) {
  return (
    <div role="group" aria-labelledby={labelledBy} className="flex flex-col gap-3">
      <div className="flex flex-wrap gap-x-5 gap-y-3">
        {skills.map((skill) => (
          <label key={skill} className="flex cursor-pointer items-center gap-2.5 text-14 text-ink">
            <span className="relative flex size-[18px] shrink-0">
              <input
                type="checkbox"
                checked={selected.includes(skill)}
                onChange={() => onChange(toggleSkill(selected, skill, skills))}
                className="peer size-[18px] cursor-pointer appearance-none rounded border border-line bg-white transition-colors checked:border-success checked:bg-success-bg"
              />
              <CircleCheckBig
                aria-hidden
                strokeWidth={2}
                nonScalingStroke
                className="pointer-events-none absolute inset-0 m-auto size-2.5 text-success-ink opacity-0 peer-checked:opacity-100"
              />
            </span>
            {skill}
          </label>
        ))}
      </div>
      {error ? (
        <p role="alert" className="text-12 font-medium text-danger-ink">
          {error}
        </p>
      ) : note ? (
        <p role="status" className="text-12 text-warning-ink">
          {note}
        </p>
      ) : (
        selected.length === 0 && (
          <p className="text-12 text-warning-ink">No skills selected — the review is saved without verified skills.</p>
        )
      )}
    </div>
  );
}
