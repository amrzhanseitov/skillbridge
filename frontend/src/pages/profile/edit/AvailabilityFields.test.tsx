import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { Availability } from '../../../api/types';
import { addDaysIso } from '../../../lib/dates';
import { todayIso } from '../../../lib/format';
import { AvailabilityFields } from './AvailabilityFields';

const today = todayIso();

function availability(availableFrom: string | null): Availability {
  return { weeklyHours: 10, availableFrom };
}

function renderFields(availableFrom: string | null) {
  const onSave = vi.fn();
  const result = render(<AvailabilityFields availability={availability(availableFrom)} onSave={onSave} />);
  const rerender = (next: string | null) =>
    result.rerender(<AvailabilityFields availability={availability(next)} onSave={onSave} />);
  return { onSave, rerender, date: screen.getByLabelText('Available from') };
}

describe('AvailabilityFields — "Available from"', () => {
  it('follows the stored date when it changes from outside', () => {
    const first = addDaysIso(today, 5);
    const second = addDaysIso(today, 40);
    const { date, rerender } = renderFields(first);
    expect(date).toHaveValue(first);

    rerender(second);
    expect(date).toHaveValue(second);

    rerender(null);
    expect(date).toHaveValue('');
  });

  it('shows the stored date again after a save the parent did not keep', () => {
    const saved = addDaysIso(today, 5);
    const typed = addDaysIso(today, 60);
    const { date, onSave, rerender } = renderFields(saved);

    fireEvent.change(date, { target: { value: typed } });
    fireEvent.blur(date);
    expect(onSave).toHaveBeenCalledWith({ availableFrom: typed });

    // The parent never applied the change (the save failed): the field shows the stored date.
    rerender(saved);
    expect(date).toHaveValue(saved);
  });

  it('keeps an invalid date with its error and does not save it', () => {
    const { date, onSave, rerender } = renderFields(null);
    const past = addDaysIso(today, -2);

    fireEvent.change(date, { target: { value: past } });
    fireEvent.blur(date);

    expect(onSave).not.toHaveBeenCalled();
    expect(date).toHaveValue(past);
    expect(date).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByText('Choose a date between today and one year from now')).toBeInTheDocument();

    rerender(null);
    expect(date).toHaveValue(past);
  });

  it('clears the date with an empty value and does not re-save an unchanged one', () => {
    const saved = addDaysIso(today, 5);
    const { date, onSave } = renderFields(saved);

    fireEvent.blur(date);
    expect(onSave).not.toHaveBeenCalled();

    fireEvent.change(date, { target: { value: '' } });
    fireEvent.keyDown(date, { key: 'Enter' });
    expect(onSave).toHaveBeenCalledWith({ availableFrom: null });

    fireEvent.blur(date);
    expect(onSave).toHaveBeenCalledTimes(1);
  });
});
