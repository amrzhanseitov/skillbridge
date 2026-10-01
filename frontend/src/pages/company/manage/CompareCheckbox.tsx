import { useId } from 'react';
import { cn } from '../../../lib/cn';

/** How an applicant card takes part in "Compare applicants" (only cards in comparable groups get one). */
export interface CompareControl {
  readonly selected: boolean;
  /** True while any applicant is selected: every checkbox stays visible so the next pick is easy. */
  readonly active: boolean;
  readonly onChange: (selected: boolean) => void;
}

interface CompareCheckboxProps {
  readonly name: string;
  readonly control: CompareControl;
}

/**
 * "Compare" checkbox on an applicant card. Hidden until the card is hovered or focused (the parent card is a
 * `group/card`), always shown on touch screens, while it is checked and while a comparison is being put together.
 */
export function CompareCheckbox({ name, control }: CompareCheckboxProps) {
  const id = useId();
  const shown = control.selected || control.active;
  return (
    <div
      className={cn(
        'flex items-center gap-1.5 rounded-md py-1 pr-1 transition-opacity duration-150 focus-within:opacity-100 [@media(hover:none)]:opacity-100',
        shown ? 'opacity-100' : 'opacity-0 group-hover/card:opacity-100',
      )}
    >
      <input
        id={id}
        type="checkbox"
        checked={control.selected}
        aria-label={`Compare ${name}`}
        onChange={(event) => control.onChange(event.target.checked)}
        className="size-4 cursor-pointer accent-navy"
      />
      <label htmlFor={id} className="cursor-pointer text-12 font-semibold text-body select-none">
        Compare
      </label>
    </div>
  );
}
