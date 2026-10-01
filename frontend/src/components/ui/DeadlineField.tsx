import { Calendar } from 'lucide-react';
import type { MouseEvent, ReactNode } from 'react';
import { cn } from '../../lib/cn';
import { isValidIsoDate } from '../../lib/dates';
import { formatDate } from '../../lib/format';
import { Field } from './FormControls';

/** Stretches the native picker indicator over the whole control so a click anywhere opens the calendar. */
const INDICATOR =
  '[&::-webkit-calendar-picker-indicator]:absolute [&::-webkit-calendar-picker-indicator]:inset-0 [&::-webkit-calendar-picker-indicator]:size-full [&::-webkit-calendar-picker-indicator]:cursor-pointer [&::-webkit-calendar-picker-indicator]:opacity-0';

function openPicker(event: MouseEvent<HTMLInputElement>) {
  try {
    event.currentTarget.showPicker();
  } catch {
    // showPicker is unsupported or not allowed here; the browser's own date input behaviour still applies.
  }
}

export interface DeadlineFieldProps {
  /** Input id (the label, error id and focus-on-error use it). */
  readonly id: string;
  readonly label?: string;
  /** YYYY-MM-DD or ''. */
  readonly value: string;
  readonly min: string;
  readonly max?: string;
  readonly error?: string;
  readonly hint?: ReactNode;
  /** Text shown while no date is chosen. */
  readonly placeholder?: string;
  readonly onChange: (value: string) => void;
}

/**
 * Native `type="date"` input (keyboard + picker for free) drawn like the Figma datepicker:
 * the transparent input sits on top of a 45px box that shows "Nov 15, 2026" and the calendar icon.
 */
export function DeadlineField({
  id,
  label = 'Deadline',
  value,
  min,
  max,
  error,
  hint,
  placeholder = 'Select a date',
  onChange,
}: DeadlineFieldProps) {
  const shown = value && isValidIsoDate(value) ? formatDate(value) : placeholder;
  return (
    <Field label={label} htmlFor={id} error={error} hint={hint} className="gap-2!">
      <div className="relative">
        <input
          id={id}
          type="date"
          value={value}
          min={min}
          max={max}
          onChange={(event) => onChange(event.target.value)}
          onClick={openPicker}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-error` : undefined}
          className={cn('peer absolute inset-0 z-10 size-full cursor-pointer opacity-0', INDICATOR)}
        />
        <div
          aria-hidden
          className={cn(
            'flex h-[45px] items-center justify-between gap-3 rounded-lg border bg-white px-3.5 text-14 transition-colors',
            error
              ? 'border-danger peer-focus:ring-[3px] peer-focus:ring-danger/15'
              : 'border-line peer-focus:border-navy peer-focus:ring-[3px] peer-focus:ring-navy/10',
            value ? 'text-ink' : 'text-muted',
          )}
        >
          <span className="truncate">{shown}</span>
          <Calendar strokeWidth={2} nonScalingStroke className="size-4 shrink-0 text-body" />
        </div>
      </div>
    </Field>
  );
}
