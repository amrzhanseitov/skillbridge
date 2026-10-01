import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { Drawer } from './Drawer';
import { Modal } from './Modal';

function renderDrawer(props: Partial<Parameters<typeof Drawer>[0]> = {}) {
  const onClose = vi.fn();
  const result = render(
    <Drawer
      open
      onClose={onClose}
      title="Stripe"
      description="UI Redesign for Mobile E-Commerce checkout flow"
      footer={<button type="button">Send</button>}
      {...props}
    >
      <p>Welcome aboard, Amir!</p>
    </Drawer>,
  );
  return { ...result, onClose };
}

describe('Drawer', () => {
  it('is a labelled dialog with a body and a pinned footer', () => {
    renderDrawer();
    const dialog = screen.getByRole('dialog', { name: 'Stripe' });
    expect(dialog).toHaveAccessibleDescription('UI Redesign for Mobile E-Commerce checkout flow');
    expect(dialog).toHaveClass('sm:w-[440px]', 'w-full', 'h-dvh');
    expect(screen.getByText('Welcome aboard, Amir!')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Send' })).toBeInTheDocument();
  });

  it('closes from the close button, Esc (cancel) and the backdrop', async () => {
    const user = userEvent.setup();
    const { onClose } = renderDrawer();
    await user.click(screen.getByRole('button', { name: 'Close panel' }));
    fireEvent(screen.getByRole('dialog'), new Event('cancel', { cancelable: true }));
    fireEvent.click(screen.getByRole('dialog'));
    expect(onClose).toHaveBeenCalledTimes(3);
  });

  it('stays open while busy and renders nothing when closed', () => {
    const { onClose, rerender } = renderDrawer({ busy: true });
    fireEvent.click(screen.getByRole('button', { name: 'Close panel' }));
    expect(onClose).not.toHaveBeenCalled();
    rerender(
      <Drawer open={false} onClose={onClose} title="Stripe">
        <p>Hidden body</p>
      </Drawer>,
    );
    expect(screen.queryByText('Hidden body')).not.toBeInTheDocument();
  });

  it('ignores Esc and clicks from a dialog nested inside it', () => {
    const onDrawerClose = vi.fn();
    const onModalClose = vi.fn();
    render(
      <Drawer open onClose={onDrawerClose} title="Stripe">
        <Modal open onClose={onModalClose} title="Report message">
          <p>Why are you reporting it?</p>
        </Modal>
      </Drawer>,
    );
    const modal = screen.getByRole('dialog', { name: 'Report message' });

    fireEvent(modal, new Event('cancel', { cancelable: true }));
    fireEvent.click(modal);

    expect(onModalClose).toHaveBeenCalledTimes(2);
    expect(onDrawerClose).not.toHaveBeenCalled();
  });
});
