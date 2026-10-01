import { useId, useState, type FormEvent, type ReactNode } from 'react';
import { Button } from '../../../components/ui/Button';
import { DeadlineField } from '../../../components/ui/DeadlineField';
import { Modal } from '../../../components/ui/Modal';
import { addDaysIso, isValidIsoDate } from '../../../lib/dates';
import { todayIso } from '../../../lib/format';

const SUGGESTED_EXTENSION_DAYS = 14;

/** Two weeks after the current deadline, or after today when it has already passed. */
export function suggestedDeadline(currentDeadline: string, today: string): string {
  return addDaysIso(currentDeadline > today ? currentDeadline : today, SUGGESTED_EXTENSION_DAYS);
}

interface DeadlineModalProps {
  readonly title: string;
  readonly description?: ReactNode;
  readonly confirmLabel: string;
  /** YYYY-MM-DD: the listing's current deadline; the field starts two weeks after it (or after today once it passed). */
  readonly currentDeadline: string;
  readonly busy: boolean;
  readonly onConfirm: (deadline: string) => void;
  readonly onClose: () => void;
}

/** Asks for a new application deadline (after today, like the API). Render only while open. */
export function DeadlineModal({ title, description, confirmLabel, currentDeadline, busy, onConfirm, onClose }: DeadlineModalProps) {
  const formId = useId();
  const fieldId = useId();
  const min = addDaysIso(todayIso(), 1);
  const [value, setValue] = useState(() => suggestedDeadline(currentDeadline, todayIso()));
  const [submitted, setSubmitted] = useState(false);
  const error = !isValidIsoDate(value) || value < min ? 'Choose a date after today' : undefined;

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmitted(true);
    if (!error) onConfirm(value);
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={title}
      description={description}
      size="sm"
      busy={busy}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button type="submit" form={formId} loading={busy}>
            {confirmLabel}
          </Button>
        </>
      }
    >
      <form id={formId} noValidate onSubmit={handleSubmit}>
        <DeadlineField
          id={fieldId}
          label="New deadline"
          value={value}
          min={min}
          error={submitted ? error : undefined}
          hint="Students can apply until the end of this day."
          onChange={setValue}
        />
      </form>
    </Modal>
  );
}
