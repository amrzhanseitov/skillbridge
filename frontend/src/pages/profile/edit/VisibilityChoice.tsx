import type { ProfileVisibility } from '../../../api/types';
import { cn } from '../../../lib/cn';
import { VISIBILITY_OPTIONS } from '../visibility';

interface VisibilityChoiceProps {
  readonly value: ProfileVisibility;
  readonly onChange: (value: ProfileVisibility) => void;
  readonly disabled?: boolean;
}

/** Radio cards "Everyone" / "Only companies I work with"; the selected card has a 1.5px navy border on bg-subtle. */
export function VisibilityChoice({ value, onChange, disabled = false }: VisibilityChoiceProps) {
  return (
    <fieldset className="flex flex-col gap-3" disabled={disabled}>
      <legend className="mb-3 text-14 font-semibold text-navy">Who can see my profile</legend>
      <div className="grid gap-3 sm:grid-cols-2">
        {VISIBILITY_OPTIONS.map((option) => {
          const selected = option.value === value;
          return (
            <label
              key={option.value}
              className={cn(
                'flex cursor-pointer items-start gap-3 rounded-lg p-4 transition-colors has-[:disabled]:cursor-not-allowed has-[:focus-visible]:ring-[3px] has-[:focus-visible]:ring-navy/15',
                selected
                  ? 'bg-subtle shadow-[inset_0_0_0_1.5px_var(--color-navy)]'
                  : 'bg-white shadow-[inset_0_0_0_1px_var(--color-line)] hover:bg-page',
              )}
            >
              <input
                type="radio"
                name="profileVisibility"
                value={option.value}
                checked={selected}
                onChange={() => onChange(option.value)}
                className="mt-0.5 size-4 shrink-0 accent-navy outline-none"
              />
              <span className="flex min-w-0 flex-col gap-1">
                <span className="text-14 font-semibold text-navy">{option.title}</span>
                <span className="text-13 leading-[1.5] text-body">{option.description}</span>
              </span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
