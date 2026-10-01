import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { Modal } from './Modal';

describe('Modal', () => {
  it('is a labelled dialog that closes from the close button, Esc (cancel) and the backdrop', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    render(
      <Modal open onClose={onClose} title="Decline Amir?" description="They will be notified." footer={<button type="button">Decline</button>}>
        <p>Pick a reason</p>
      </Modal>,
    );
    const dialog = screen.getByRole('dialog', { name: 'Decline Amir?' });
    expect(dialog).toHaveAccessibleDescription('They will be notified.');

    await user.click(screen.getByRole('button', { name: 'Close dialog' }));
    fireEvent(dialog, new Event('cancel', { cancelable: true }));
    fireEvent.click(dialog);
    fireEvent.click(screen.getByText('Pick a reason'));

    expect(onClose).toHaveBeenCalledTimes(3);
  });

  it('stays open while busy', () => {
    const onClose = vi.fn();
    render(<Modal open busy onClose={onClose} title="Sending" />);
    fireEvent(screen.getByRole('dialog'), new Event('cancel', { cancelable: true }));
    fireEvent.click(screen.getByRole('button', { name: 'Close dialog' }));
    expect(onClose).not.toHaveBeenCalled();
  });

  it('ignores Esc and clicks from a dialog nested inside it', () => {
    const onOuterClose = vi.fn();
    const onInnerClose = vi.fn();
    render(
      <Modal open onClose={onOuterClose} title="Compare applicants" size="xl">
        <Modal open onClose={onInnerClose} title="Decline Amir?" size="sm">
          <p>Pick a reason</p>
        </Modal>
      </Modal>,
    );
    const inner = screen.getByRole('dialog', { name: 'Decline Amir?' });

    fireEvent(inner, new Event('cancel', { cancelable: true }));
    fireEvent.click(inner);

    expect(onInnerClose).toHaveBeenCalledTimes(2);
    expect(onOuterClose).not.toHaveBeenCalled();
  });
});
