import { cn } from '../../lib/cn';

export interface ChoiceOption<T extends string> {
  readonly value: T;
  readonly label: string;
}

interface BaseProps<T extends string> {
  readonly options: readonly ChoiceOption<T>[];
  /** Accessible name of the group, e.g. "Reason". */
  readonly label: string;
  readonly disabled?: boolean;
  readonly className?: string;
}

interface SingleProps<T extends string> extends BaseProps<T> {
  readonly multiple?: false;
  readonly value: T | null;
  /** Clicking the selected chip again clears it (null). */
  readonly onChange: (value: T | null) => void;
}

interface MultipleProps<T extends string> extends BaseProps<T> {
  readonly multiple: true;
  readonly value: readonly T[];
  readonly onChange: (value: readonly T[]) => void;
  /** Unselected chips are disabled once this many are chosen. */
  readonly max?: number;
}

export type ChoiceChipsProps<T extends string> = SingleProps<T> | MultipleProps<T>;

const CHIP =
  'inline-flex h-8 items-center rounded-full border px-3.5 text-13 font-medium whitespace-nowrap transition-colors disabled:cursor-not-allowed disabled:opacity-50';

function isSelected<T extends string>(props: ChoiceChipsProps<T>, value: T): boolean {
  return props.multiple ? props.value.includes(value) : props.value === value;
}

function toggle<T extends string>(props: ChoiceChipsProps<T>, value: T): void {
  if (!props.multiple) {
    props.onChange(props.value === value ? null : value);
    return;
  }
  const next = props.value.includes(value) ? props.value.filter((item) => item !== value) : [...props.value, value];
  props.onChange(next);
}

/**
 * Quick-pick chips (decline reasons, hours per week, suggestions): toggle buttons with `aria-pressed`.
 * Selected chips are navy with white text; the others white with a line border.
 */
export function ChoiceChips<T extends string>(props: ChoiceChipsProps<T>) {
  const { options, label, disabled = false, className } = props;
  const full = props.multiple && props.max !== undefined && props.value.length >= props.max;
  return (
    <div role="group" aria-label={label} className={cn('flex flex-wrap gap-2', className)}>
      {options.map((option) => {
        const selected = isSelected(props, option.value);
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={selected}
            disabled={disabled || (full && !selected)}
            onClick={() => toggle(props, option.value)}
            className={cn(
              CHIP,
              selected
                ? 'border-navy bg-navy text-white hover:bg-navy-hover'
                : 'border-line bg-white text-body hover:bg-subtle hover:text-navy',
            )}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
