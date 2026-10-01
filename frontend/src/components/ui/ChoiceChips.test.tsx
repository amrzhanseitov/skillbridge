import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it } from 'vitest';
import { ChoiceChips, type ChoiceOption } from './ChoiceChips';

type Reason = 'skills' | 'filled' | 'portfolio';
const OPTIONS: readonly ChoiceOption<Reason>[] = [
  { value: 'skills', label: "Skills don't match yet" },
  { value: 'filled', label: 'Position filled' },
  { value: 'portfolio', label: 'Missing portfolio' },
];

function Single() {
  const [value, setValue] = useState<Reason | null>(null);
  return <ChoiceChips label="Reason" options={OPTIONS} value={value} onChange={setValue} />;
}

function Multiple() {
  const [value, setValue] = useState<readonly Reason[]>([]);
  return <ChoiceChips multiple max={2} label="Reasons" options={OPTIONS} value={value} onChange={setValue} />;
}

describe('ChoiceChips', () => {
  it('selects one chip at a time and clears it on a second click', async () => {
    const user = userEvent.setup();
    render(<Single />);
    expect(screen.getByRole('group', { name: 'Reason' })).toBeInTheDocument();
    const filled = screen.getByRole('button', { name: 'Position filled' });
    await user.click(filled);
    expect(filled).toHaveAttribute('aria-pressed', 'true');
    await user.click(screen.getByRole('button', { name: 'Missing portfolio' }));
    expect(filled).toHaveAttribute('aria-pressed', 'false');
    await user.click(screen.getByRole('button', { name: 'Missing portfolio' }));
    expect(screen.getByRole('button', { name: 'Missing portfolio' })).toHaveAttribute('aria-pressed', 'false');
  });

  it('toggles several chips up to the max', async () => {
    const user = userEvent.setup();
    render(<Multiple />);
    await user.click(screen.getByRole('button', { name: "Skills don't match yet" }));
    await user.click(screen.getByRole('button', { name: 'Position filled' }));
    expect(screen.getByRole('button', { name: 'Missing portfolio' })).toBeDisabled();
    await user.click(screen.getByRole('button', { name: 'Position filled' }));
    expect(screen.getByRole('button', { name: 'Missing portfolio' })).toBeEnabled();
    expect(screen.getByRole('button', { name: "Skills don't match yet" })).toHaveAttribute('aria-pressed', 'true');
  });
});
