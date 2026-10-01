import { useId, useState } from 'react';
import type { CompanyApplicant } from '../../../api/types';
import { ChoiceChips } from '../../../components/ui/ChoiceChips';
import { ConfirmModal } from '../../../components/ui/ConfirmModal';
import { Field, TextArea } from '../../../components/ui/FormControls';
import { DECLINE_REASON_MAX } from '../../../lib/limits';
import {
  composeDeclineReason,
  DECLINE_REASON_OPTIONS,
  declineReasonLabel,
  type DeclineReasonKey,
  validateDeclineReason,
} from './decisionForms';

interface ReasonFieldsProps {
  readonly firstName: string;
  readonly chip: DeclineReasonKey | null;
  readonly note: string;
  readonly length: number;
  readonly error?: string;
  readonly busy: boolean;
  readonly onChip: (chip: DeclineReasonKey | null) => void;
  readonly onNote: (note: string) => void;
}

function ReasonFields({ firstName, chip, note, length, error, busy, onChip, onNote }: ReasonFieldsProps) {
  const noteId = useId();
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <span className="text-14 font-semibold text-navy">
          Reason <span className="font-normal text-muted">(optional)</span>
        </span>
        <ChoiceChips label="Reason" options={DECLINE_REASON_OPTIONS} value={chip} onChange={onChip} disabled={busy} />
      </div>
      <Field
        label="Note for the student (optional)"
        htmlFor={noteId}
        error={error}
        hint={`${firstName} sees your reason as feedback on their application.`}
        aside={<span className="text-12 text-muted tabular-nums">{`${length} / ${DECLINE_REASON_MAX}`}</span>}
      >
        <TextArea
          id={noteId}
          rows={3}
          value={note}
          onChange={(event) => onNote(event.target.value)}
          placeholder="What could make their next application stronger?"
          className="min-h-[96px]"
          invalid={Boolean(error)}
          disabled={busy}
        />
      </Field>
    </div>
  );
}

interface DeclineApplicantModalProps {
  readonly applicant: Pick<CompanyApplicant, 'student' | 'project'>;
  readonly busy: boolean;
  /** The composed reason; '' when the company gave none. */
  readonly onConfirm: (reason: string) => void;
  readonly onClose: () => void;
}

/** Decline confirmation with optional quick reasons and a note, shown to the student as feedback. */
export function DeclineApplicantModal({ applicant, busy, onConfirm, onClose }: DeclineApplicantModalProps) {
  const [chip, setChip] = useState<DeclineReasonKey | null>(null);
  const [note, setNote] = useState('');
  const name = applicant.student.fullName;
  const reason = composeDeclineReason(declineReasonLabel(chip), note);
  const error = validateDeclineReason(reason);
  return (
    <ConfirmModal
      title={`Decline ${name}?`}
      description={
        <>
          {name} will be notified that their application for “{applicant.project.title}” was not accepted. This can’t
          be undone.
        </>
      }
      confirmLabel="Decline application"
      cancelLabel="Keep application"
      tone="danger"
      size="md"
      busy={busy}
      confirmDisabled={Boolean(error)}
      onConfirm={() => onConfirm(reason)}
      onClose={onClose}
    >
      <ReasonFields
        firstName={name.split(' ')[0] || name}
        chip={chip}
        note={note}
        length={reason.length}
        error={error}
        busy={busy}
        onChip={setChip}
        onNote={setNote}
      />
    </ConfirmModal>
  );
}
