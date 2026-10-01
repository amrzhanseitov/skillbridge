import type { MyApplication } from '../../api/types';
import { Button } from '../../components/ui/Button';
import { Field, TextArea, TextInput } from '../../components/ui/FormControls';
import { Modal } from '../../components/ui/Modal';
import { cn } from '../../lib/cn';
import { ChangeRequestCallout } from './ChangeRequestCallout';
import { DeliverablesChecklist } from './DeliverablesChecklist';
import { activeChangeRequest } from './rowState';
import { NOTES_MAX } from './submissionValidation';
import { type SubmissionForm, useSubmissionForm } from './useSubmissionForm';

interface SubmitDeliverablesDialogProps {
  readonly application: MyApplication;
  readonly onClose: () => void;
}

/**
 * Submit deliverables, or resubmit them after a change request: then the form starts from the previous link and
 * notes and a warning callout repeats what the company asked for.
 */
export function SubmitDeliverablesDialog({ application, onClose }: SubmitDeliverablesDialogProps) {
  const form = useSubmissionForm(application, onClose);
  const { project } = application;
  const companyName = project.company.name;
  const changeRequest = activeChangeRequest(application);

  return (
    <Modal
      open
      onClose={onClose}
      busy={form.isPending}
      title={form.isResubmission ? 'Resubmit deliverables' : 'Submit deliverables'}
      description={`${project.title} · ${companyName}`}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={form.isPending}>
            Cancel
          </Button>
          <Button type="submit" form={form.formId} loading={form.isPending}>
            {form.isResubmission ? 'Resubmit' : 'Submit deliverables'}
          </Button>
        </>
      }
    >
      <form id={form.formId} noValidate onSubmit={form.submit} className="flex flex-col gap-6">
        {changeRequest && <ChangeRequestCallout companyName={companyName} note={changeRequest.note} />}
        <DeliverablesChecklist projectId={project.id} />
        <SubmissionFields form={form} companyName={companyName} />
      </form>
    </Modal>
  );
}

function SubmissionFields({ form, companyName }: { readonly form: SubmissionForm; readonly companyName: string }) {
  const { values, errors } = form;
  // Counted like the validation (trimmed), so the counter never disagrees with what is accepted.
  const notesLength = values.notes.trim().length;
  return (
    <>
      <Field
        label="Link to your work"
        htmlFor={form.linkId}
        error={errors.linkUrl}
        hint="A public GitHub repository, Figma file, Google Drive folder or deployed demo."
      >
        <TextInput
          id={form.linkId}
          type="url"
          inputMode="url"
          autoComplete="url"
          placeholder="https://github.com/you/project"
          value={values.linkUrl}
          invalid={Boolean(errors.linkUrl)}
          onChange={(event) => form.change({ ...values, linkUrl: event.target.value })}
        />
      </Field>
      <Field
        label={`Notes for ${companyName}`}
        htmlFor={form.notesId}
        error={errors.notes}
        hint="Optional. How to review your work, decisions you made, anything the team should know."
        aside={
          <span className={cn('text-12 tabular-nums', notesLength > NOTES_MAX ? 'text-danger-ink' : 'text-muted')}>
            {notesLength} / {NOTES_MAX}
          </span>
        }
      >
        <TextArea
          id={form.notesId}
          rows={4}
          placeholder="Summarize what you delivered and how to review it."
          value={values.notes}
          invalid={Boolean(errors.notes)}
          onChange={(event) => form.change({ ...values, notes: event.target.value })}
        />
      </Field>
    </>
  );
}
