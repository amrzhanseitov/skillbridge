import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it } from 'vitest';
import { Switch } from './Switch';

function Harness({ initial = false, disabled = false }: { readonly initial?: boolean; readonly disabled?: boolean }) {
  const [checked, setChecked] = useState(initial);
  return (
    <Switch
      checked={checked}
      onChange={setChecked}
      label="Let companies find me and invite me to projects"
      description="Anyone with a company account can find you and invite you."
      disabled={disabled}
    />
  );
}

describe('Switch', () => {
  it('is a labelled switch that toggles on click, on its label and with the keyboard', async () => {
    const user = userEvent.setup();
    render(<Harness />);
    const toggle = screen.getByRole('switch', { name: 'Let companies find me and invite me to projects' });
    expect(toggle).toHaveAccessibleDescription('Anyone with a company account can find you and invite you.');
    expect(toggle).not.toBeChecked();

    await user.click(toggle);
    expect(toggle).toBeChecked();
    await user.click(screen.getByText('Let companies find me and invite me to projects'));
    expect(toggle).not.toBeChecked();
    toggle.focus();
    await user.keyboard(' ');
    expect(toggle).toBeChecked();
  });

  it('does nothing while disabled', async () => {
    const user = userEvent.setup();
    render(<Harness initial disabled />);
    const toggle = screen.getByRole('switch');
    await user.click(toggle);
    expect(toggle).toBeChecked();
    expect(toggle).toBeDisabled();
  });
});
