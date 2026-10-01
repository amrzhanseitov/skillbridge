import { X } from 'lucide-react';
import { useMemo } from 'react';
import { FilterDropdown } from '../../components/ui/FilterDropdown';
import type { FilterOption, OptionsStatus } from '../../components/ui/filterMenu';
import { TALENT_SKILLS_MAX } from '../../lib/limits';

const SEARCHABLE_THRESHOLD = 8;

interface SkillsFilterProps {
  /** The picked skills (a student needs at least one of them), at most TALENT_SKILLS_MAX. */
  readonly skills: readonly string[];
  readonly onChange: (skills: readonly string[]) => void;
  readonly options: readonly FilterOption<string>[];
  readonly status: OptionsStatus;
  readonly onRetry: () => void;
}

interface SkillChipProps {
  readonly skill: string;
  readonly onRemove: () => void;
}

/** A picked skill, in the active FilterDropdown chip style (navy border and text) with an × that removes it. */
function SkillChip({ skill, onRemove }: SkillChipProps) {
  return (
    <div className="flex h-[37px] items-center gap-1 rounded-lg border border-navy bg-white pl-[15px] text-14 font-medium text-navy">
      <span className="whitespace-nowrap">{skill}</span>
      <button
        type="button"
        onClick={onRemove}
        aria-label={`Remove ${skill} from the skills filter`}
        className="mr-[11px] flex size-[22px] items-center justify-center rounded-md transition-colors hover:bg-subtle"
      >
        <X size={14} nonScalingStroke aria-hidden />
      </button>
    </div>
  );
}

/**
 * The Skills filter: a "Skills" dropdown that adds one skill at a time (up to five, matched as "any of") and a chip
 * per picked skill. The dropdown stays in place, so the filter row does not jump while picking.
 */
export function SkillsFilter({ skills, onChange, options, status, onRetry }: SkillsFilterProps) {
  const full = skills.length >= TALENT_SKILLS_MAX;
  const remaining = useMemo(() => {
    const picked = new Set(skills.map((skill) => skill.toLowerCase()));
    return full ? [] : options.filter((option) => !picked.has(option.value.toLowerCase()));
  }, [full, options, skills]);

  return (
    <>
      <FilterDropdown
        label="Skills"
        options={remaining}
        value={null}
        onChange={(value) => value && onChange([...skills, value])}
        searchable={remaining.length > SEARCHABLE_THRESHOLD}
        searchLabel="Filter skills"
        status={status}
        onRetry={onRetry}
        emptyText={full ? `Up to ${TALENT_SKILLS_MAX} skills at a time` : 'No skills listed yet'}
      />
      {skills.map((skill) => (
        <SkillChip key={skill} skill={skill} onRemove={() => onChange(skills.filter((picked) => picked !== skill))} />
      ))}
    </>
  );
}
