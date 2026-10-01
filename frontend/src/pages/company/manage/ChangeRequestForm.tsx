import { useId, useState, type FormEvent } from 'react';
import { isApiError } from '../../../api/client';
import type { CompanyApplicant } from '../../../api/types';
import { Field, TextArea } from '../../../components/ui/FormControls';
import { Pill } from '../../../components/ui/Pill';
import { CHANGE_NOTE_MAX } from '../../../lib/limits';
import { revisionsLeftLabel, validateChangeNote } from '../shared/decisionForms';
import { focusFieldById } from '../shared/focusField';

interface ChangeRequestFormProps {
  readonly id: string;
  readonly applicant: CompanyApplicant;
  readonly serverError: unknown;
  readonly onSubmit: (note: string) => void;
}

function serverNoteError(error: unknown): string | undefined {
  return isApiError(error) ? error.fieldError('note') : undefined;
}

/** "What should be improved?": sends the work back to "In progress" with a note (10–2000 characters). */
export function ChangeRequestForm({ id, applicant, serverError, onSubmit }: ChangeRequestFormProps) {
  const noteId = useId();
  const [note, setNote] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [editedSinceError, setEditedSinceError] = useState(false);
  const firstName = applicant.student.fullName.split(' ')[0] || applicant.student.fullName;
  const clientError = submitted ? validateChangeNote(note) : undefined;
  const error = clientError ?? (editedSinceError ? undefined : serverNoteError(serverError));

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmitted(true);
    setEditedSinceError(false);
    if (validateChangeNote(note)) focusFieldById(noteId);
    else onSubmit(note.trim());
  };
  const counter = `${note.trim().length.toLocaleString('en-US')} / ${CHANGE_NOTE_MAX.toLocaleString('en-US')}`;

  return (
    <form id={id} noValidate onSubmit={handleSubmit} className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <Pill tone="warning">{revisionsLeftLabel(applicant.revisionCount)}</Pill>
        <span className="text-13 text-muted">The work goes back to “In progress” with at least 7 more days.</span>
      </div>
      <Field
        label="What should be improved?"
        htmlFor={noteId}
        error={error}
        hint={`${firstName} sees this note on My Projects and can resubmit.`}
        aside={<span className="text-12 text-muted tabular-nums">{counter}</span>}
      >
        <TextArea
          id={noteId}
          rows={5}
          value={note}
          maxLength={CHANGE_NOTE_MAX}
          onChange={(event) => {
            setNote(event.target.value);
            setEditedSinceError(true);
          }}
          placeholder="e.g. Please add the usability test notes and fix the contrast issues on the payment step."
          invalid={Boolean(error)}
        />
      </Field>
    </form>
  );
}
