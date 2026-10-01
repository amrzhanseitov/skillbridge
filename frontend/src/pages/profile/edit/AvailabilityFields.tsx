import { useState } from 'react';
import type { Availability, UpdateVisibilityInput } from '../../../api/types';
import { Field, Select, TextInput } from '../../../components/ui/FormControls';
import { todayIso } from '../../../lib/format';
import { availableFromBounds, availableFromError, hoursOptions } from '../visibility';

interface AvailabilityFieldsProps {
  readonly availability: Availability;
  readonly onSave: (input: UpdateVisibilityInput) => void;
  readonly disabled?: boolean;
}

/**
 * Hours per week (5/10/15/20/30) and "Available from"; each saves on its own (the date on blur or Enter).
 * The date keeps a local draft only while the student is editing it (or while it is invalid): once committed the
 * field shows `availability` again — the pending value during the save, and the stored one if the save fails or
 * the profile changes elsewhere.
 */
export function AvailabilityFields({ availability, onSave, disabled = false }: AvailabilityFieldsProps) {
  const today = todayIso();
  const stored = availability.availableFrom;
  const [draft, setDraft] = useState<string | null>(null);
  const [error, setError] = useState<string | undefined>(undefined);
  const bounds = availableFromBounds(today);
  const shown = draft ?? stored ?? '';

  const commitDate = () => {
    const value = shown.trim();
    const found = value === (stored ?? '') ? undefined : availableFromError(value, stored, today);
    setError(found);
    if (found) return;
    setDraft(null);
    if (value !== (stored ?? '')) onSave({ availableFrom: value === '' ? null : value });
  };

  return (
    <div className="grid gap-6 sm:grid-cols-2">
      <Field label="Hours per week" htmlFor="weeklyHours" hint="How much time you can give a project.">
        <Select
          id="weeklyHours"
          value={availability.weeklyHours === null ? '' : String(availability.weeklyHours)}
          disabled={disabled}
          onChange={(event) => onSave({ weeklyHours: event.target.value === '' ? null : Number(event.target.value) })}
        >
          <option value="">Not specified</option>
          {hoursOptions(availability.weeklyHours).map((hours) => (
            <option key={hours} value={String(hours)}>
              {hours} hours
            </option>
          ))}
        </Select>
      </Field>
      <Field label="Available from" htmlFor="availableFrom" error={error} hint="Leave it empty if you can start now.">
        <TextInput
          id="availableFrom"
          type="date"
          value={shown}
          min={bounds.min}
          max={bounds.max}
          disabled={disabled}
          invalid={Boolean(error)}
          onChange={(event) => setDraft(event.target.value)}
          onBlur={commitDate}
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              event.preventDefault();
              commitDate();
            }
          }}
        />
      </Field>
    </div>
  );
}
