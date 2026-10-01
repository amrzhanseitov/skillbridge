import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { Popover } from './Popover';

function NotePopover() {
  return (
    <div>
      <Popover
        label="Private note"
        align="end"
        trigger={(props) => (
          <button type="button" {...props}>
            Add note
          </button>
        )}
      >
        {(close) => (
          <>
            <label htmlFor="note">Note</label>
            <textarea id="note" />
            <button type="button" onClick={close}>
              Save
            </button>
          </>
        )}
      </Popover>
      <button type="button">Outside</button>
    </div>
  );
}

describe('Popover', () => {
  it('opens a labelled panel, focuses its first control and closes with Esc back to the trigger', async () => {
    const user = userEvent.setup();
    render(<NotePopover />);
    const trigger = screen.getByRole('button', { name: 'Add note' });
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
    expect(trigger).toHaveAttribute('aria-haspopup', 'dialog');

    await user.click(trigger);
    const panel = screen.getByRole('dialog', { name: 'Private note' });
    expect(trigger).toHaveAttribute('aria-controls', panel.id);
    expect(screen.getByLabelText('Note')).toHaveFocus();

    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
  });

  it('closes from inside (render prop) and on an outside click', async () => {
    const user = userEvent.setup();
    render(<NotePopover />);
    await user.click(screen.getByRole('button', { name: 'Add note' }));
    await user.click(screen.getByRole('button', { name: 'Save' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Add note' }));
    await user.click(screen.getByRole('button', { name: 'Outside' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});
