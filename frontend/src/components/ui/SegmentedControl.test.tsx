import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { SegmentedControl, type SegmentOption } from './SegmentedControl';

type Sort = 'match' | 'newest' | 'rating';
const OPTIONS: readonly SegmentOption<Sort>[] = [
  { value: 'match', label: 'Best match' },
  { value: 'newest', label: 'Newest' },
  { value: 'rating', label: 'Highest rated' },
];

function Harness({ onChange }: { readonly onChange: (value: Sort) => void }) {
  const [value, setValue] = useState<Sort>('match');
  return (
    <SegmentedControl
      label="Sort applicants"
      options={OPTIONS}
      value={value}
      onChange={(next) => {
        setValue(next);
        onChange(next);
      }}
    />
  );
}

describe('SegmentedControl', () => {
  it('is a radio group with one checked, tabbable option', () => {
    render(<Harness onChange={vi.fn()} />);
    expect(screen.getByRole('radiogroup', { name: 'Sort applicants' })).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'Best match' })).toBeChecked();
    expect(screen.getByRole('radio', { name: 'Best match' })).toHaveAttribute('tabindex', '0');
    expect(screen.getByRole('radio', { name: 'Newest' })).toHaveAttribute('tabindex', '-1');
  });

  it('selects on click and moves with arrow keys, Home and End', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Harness onChange={onChange} />);
    await user.click(screen.getByRole('radio', { name: 'Highest rated' }));
    expect(onChange).toHaveBeenLastCalledWith('rating');

    await user.keyboard('{ArrowRight}');
    expect(screen.getByRole('radio', { name: 'Best match' })).toBeChecked();
    expect(screen.getByRole('radio', { name: 'Best match' })).toHaveFocus();
    await user.keyboard('{ArrowLeft}');
    expect(onChange).toHaveBeenLastCalledWith('rating');
    await user.keyboard('{Home}');
    expect(onChange).toHaveBeenLastCalledWith('match');
    await user.keyboard('{End}');
    expect(onChange).toHaveBeenLastCalledWith('rating');
  });

  it('does not report a click on the selected option', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Harness onChange={onChange} />);
    await user.click(screen.getByRole('radio', { name: 'Best match' }));
    expect(onChange).not.toHaveBeenCalled();
  });
});
