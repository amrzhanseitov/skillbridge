import { useRef, type KeyboardEvent } from 'react';
import { cn } from '../../lib/cn';

export interface SegmentOption<T extends string> {
  readonly value: T;
  readonly label: string;
}

interface SegmentedControlProps<T extends string> {
  readonly options: readonly SegmentOption<T>[];
  readonly value: T;
  readonly onChange: (value: T) => void;
  /** Accessible name of the group, e.g. "Sort applicants". */
  readonly label: string;
  readonly size?: 'sm' | 'md';
  readonly className?: string;
}

const SIZES = { sm: 'h-8 px-3 text-13', md: 'h-9 px-4 text-14' } as const;

function nextIndex(key: string, current: number, count: number): number | null {
  if (key === 'ArrowRight' || key === 'ArrowDown') return (current + 1) % count;
  if (key === 'ArrowLeft' || key === 'ArrowUp') return (current - 1 + count) % count;
  if (key === 'Home') return 0;
  if (key === 'End') return count - 1;
  return null;
}

/**
 * Single choice between a few views (e.g. "Best match / Newest / Highest rated"): a radio group drawn as a
 * gray track with a white selected segment. Arrow keys, Home and End move the selection.
 */
export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  label,
  size = 'md',
  className,
}: SegmentedControlProps<T>) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const selected = Math.max(0, options.findIndex((option) => option.value === value));

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const next = nextIndex(event.key, selected, options.length);
    const option = next === null ? undefined : options[next];
    if (next === null || !option) return;
    event.preventDefault();
    onChange(option.value);
    refs.current[next]?.focus();
  };

  return (
    <div
      role="radiogroup"
      aria-label={label}
      onKeyDown={onKeyDown}
      className={cn('inline-flex max-w-full items-center gap-1 overflow-x-auto rounded-lg bg-subtle p-1', className)}
    >
      {options.map((option, index) => {
        const checked = index === selected;
        return (
          <button
            key={option.value}
            ref={(element) => {
              refs.current[index] = element;
            }}
            type="button"
            role="radio"
            aria-checked={checked}
            tabIndex={checked ? 0 : -1}
            onClick={() => option.value !== value && onChange(option.value)}
            className={cn(
              'shrink-0 rounded-md font-medium whitespace-nowrap transition-colors',
              SIZES[size],
              checked ? 'bg-white font-semibold text-navy shadow-[0_1px_2px_rgb(15_23_42/0.08)]' : 'text-body hover:text-navy',
            )}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
