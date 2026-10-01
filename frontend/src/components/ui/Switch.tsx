import { useId, type ReactNode } from 'react';
import { cn } from '../../lib/cn';

interface SwitchProps {
  readonly checked: boolean;
  readonly onChange: (checked: boolean) => void;
  /** Visible label (the accessible name). */
  readonly label: ReactNode;
  /** Helper text under the label (the accessible description). */
  readonly description?: ReactNode;
  readonly id?: string;
  readonly disabled?: boolean;
  /** Keeps the label for screen readers only. */
  readonly hideLabel?: boolean;
  readonly className?: string;
}

/** On/off toggle (`role="switch"`): 40×24 navy track when on, gray when off; the label toggles it too. */
export function Switch({ checked, onChange, label, description, id, disabled = false, hideLabel = false, className }: SwitchProps) {
  const generatedId = useId();
  const switchId = id ?? generatedId;
  const labelId = `${switchId}-label`;
  const descriptionId = `${switchId}-description`;
  return (
    <div className={cn('flex items-start justify-between gap-4', className)}>
      <div className={cn('flex min-w-0 flex-col gap-1', hideLabel && 'sr-only')}>
        <label id={labelId} htmlFor={switchId} className="cursor-pointer text-14 font-semibold text-navy">
          {label}
        </label>
        {description && (
          <p id={descriptionId} className="text-13 leading-[1.5] text-body">
            {description}
          </p>
        )}
      </div>
      <button
        id={switchId}
        type="button"
        role="switch"
        aria-checked={checked}
        aria-labelledby={labelId}
        aria-describedby={description ? descriptionId : undefined}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={cn(
          'relative inline-flex h-6 w-10 shrink-0 items-center rounded-full transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-50',
          checked ? 'bg-navy' : 'bg-line',
        )}
      >
        <span
          aria-hidden
          className={cn(
            'size-5 rounded-full bg-white shadow-[0_1px_3px_rgb(15_23_42/0.25)] transition-transform duration-150',
            checked ? 'translate-x-[18px]' : 'translate-x-0.5',
          )}
        />
      </button>
    </div>
  );
}
