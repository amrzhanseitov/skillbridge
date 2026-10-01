import type { ReactNode } from 'react';
import { Button } from './Button';
import { Modal } from './Modal';

interface ConfirmModalProps {
  readonly title: string;
  readonly description?: ReactNode;
  readonly confirmLabel: string;
  readonly cancelLabel?: string;
  readonly tone?: 'primary' | 'danger';
  readonly busy?: boolean;
  /** Keeps the confirm button disabled (e.g. until a required reason is filled in). */
  readonly confirmDisabled?: boolean;
  /** Optional body between the description and the buttons (reason chips, a textarea, a checkbox). */
  readonly children?: ReactNode;
  readonly size?: 'sm' | 'md';
  readonly onConfirm: () => void;
  readonly onClose: () => void;
}

/**
 * Small confirmation dialog. Render it only while it should be visible (`{open && <ConfirmModal … />}`)
 * so each confirmation starts fresh.
 */
export function ConfirmModal({
  title,
  description,
  confirmLabel,
  cancelLabel = 'Cancel',
  tone = 'primary',
  busy = false,
  confirmDisabled = false,
  children,
  size = 'sm',
  onConfirm,
  onClose,
}: ConfirmModalProps) {
  return (
    <Modal
      open
      onClose={onClose}
      title={title}
      description={description}
      size={size}
      busy={busy}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={busy}>
            {cancelLabel}
          </Button>
          <Button variant={tone} onClick={onConfirm} loading={busy} disabled={confirmDisabled}>
            {confirmLabel}
          </Button>
        </>
      }
    >
      {children}
    </Modal>
  );
}
