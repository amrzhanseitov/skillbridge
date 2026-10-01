import { Building2, GraduationCap, type LucideIcon } from 'lucide-react';
import { useId } from 'react';
import type { UserRole } from '../../api/types';
import { cn } from '../../lib/cn';

interface RoleOption {
  readonly value: UserRole;
  readonly title: string;
  readonly description: string;
  readonly icon: LucideIcon;
}

const OPTIONS: readonly RoleOption[] = [
  {
    value: 'student',
    title: "I'm a student",
    description: 'Apply to projects and build a verified Skill Passport',
    icon: GraduationCap,
  },
  {
    value: 'company',
    title: "I'm a company",
    description: 'Publish micro-projects and verify talent',
    icon: Building2,
  },
];

interface RoleCardProps {
  readonly option: RoleOption;
  readonly name: string;
  readonly checked: boolean;
  readonly onSelect: (role: UserRole) => void;
}

/** A native radio (visually hidden) wrapped in a card, so arrow keys and screen readers just work. */
function RoleCard({ option, name, checked, onSelect }: RoleCardProps) {
  const Icon = option.icon;
  const titleId = useId();
  const descriptionId = useId();
  return (
    <label
      className={cn(
        'relative flex cursor-pointer flex-col gap-3 rounded-xl border p-4 transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-info',
        checked ? 'border-navy bg-page ring-1 ring-navy' : 'border-line bg-white hover:border-muted',
      )}
    >
      <input
        type="radio"
        name={name}
        value={option.value}
        checked={checked}
        onChange={() => onSelect(option.value)}
        aria-labelledby={titleId}
        aria-describedby={descriptionId}
        className="sr-only"
      />
      <span className="flex items-center justify-between">
        <span
          aria-hidden
          className={cn(
            'flex size-9 items-center justify-center rounded-lg transition-colors',
            checked ? 'bg-navy text-white' : 'bg-tag text-tag-ink',
          )}
        >
          <Icon nonScalingStroke className="size-[18px]" />
        </span>
        <span
          aria-hidden
          className={cn(
            'size-[18px] rounded-full border bg-white transition-all',
            checked ? 'border-[5px] border-navy' : 'border-line',
          )}
        />
      </span>
      <span className="flex flex-col gap-1">
        <span id={titleId} className="text-14 font-bold text-navy">
          {option.title}
        </span>
        <span id={descriptionId} className="text-12 leading-[1.45] text-body">
          {option.description}
        </span>
      </span>
    </label>
  );
}

interface RoleSelectorProps {
  readonly value: UserRole;
  readonly onChange: (role: UserRole) => void;
}

export function RoleSelector({ value, onChange }: RoleSelectorProps) {
  const name = useId();
  return (
    <fieldset>
      <legend className="mb-3 text-14 font-semibold text-navy">I'm joining as</legend>
      <div className="grid gap-3 sm:grid-cols-2">
        {OPTIONS.map((option) => (
          <RoleCard key={option.value} option={option} name={name} checked={value === option.value} onSelect={onChange} />
        ))}
      </div>
    </fieldset>
  );
}
