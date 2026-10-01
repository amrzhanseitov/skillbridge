import { useMutation } from '@tanstack/react-query';
import { useEffect, useId, useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import { errorMessage, isApiError } from '../../api/client';
import { applicationsApi } from '../../api/endpoints';
import type { MyApplication, SubmitDeliverablesInput } from '../../api/types';
import { activeChangeRequest } from './rowState';
import { hasErrors, type SubmissionErrors, type SubmissionValues, validateSubmission } from './submissionValidation';
import { useRefreshAfterApplicationChange } from './useRefreshAfterApplicationChange';

/** Maps server-side validation issues (400 VALIDATION_ERROR) onto the two form fields. */
function serverFieldErrors(error: unknown): SubmissionErrors | null {
  if (!isApiError(error)) return null;
  const linkUrl = error.fieldError('linkUrl');
  const notes = error.fieldError('notes');
  if (!linkUrl && !notes) return null;
  return { ...(linkUrl ? { linkUrl } : {}), ...(notes ? { notes } : {}) };
}

export interface SubmissionForm {
  readonly formId: string;
  readonly linkId: string;
  readonly notesId: string;
  readonly values: SubmissionValues;
  readonly errors: SubmissionErrors;
  /** Set after a change request: the dialog becomes "Resubmit deliverables". */
  readonly isResubmission: boolean;
  readonly isPending: boolean;
  readonly change: (next: SubmissionValues) => void;
  readonly submit: (event: FormEvent<HTMLFormElement>) => void;
}

/** POST the deliverables; on success refresh the workflow queries, toast and close; field errors go to `onFieldErrors`. */
function useSubmitMutation(
  application: MyApplication,
  isResubmission: boolean,
  onClose: () => void,
  onFieldErrors: (errors: SubmissionErrors) => void,
) {
  const refresh = useRefreshAfterApplicationChange();
  return useMutation({
    mutationFn: (input: SubmitDeliverablesInput) => applicationsApi.submit(application.id, input),
    onSuccess: async () => {
      await refresh();
      toast.success(`Deliverables ${isResubmission ? 'resubmitted' : 'submitted'} to ${application.project.company.name}`);
      onClose();
    },
    onError: (error) => {
      const fieldErrors = serverFieldErrors(error);
      if (fieldErrors) onFieldErrors(fieldErrors);
      else toast.error(errorMessage(error));
    },
  });
}

/**
 * State of the submit / resubmit form: a resubmission starts from the previous link and notes. Errors show after
 * the first attempt and then follow every keystroke; server field errors land on their field.
 */
export function useSubmissionForm(application: MyApplication, onClose: () => void): SubmissionForm {
  const [formId, linkId, notesId] = [useId(), useId(), useId()];
  const isResubmission = activeChangeRequest(application) !== null;
  const previous = isResubmission ? application.submission : null;
  const [values, setValues] = useState<SubmissionValues>({ linkUrl: previous?.linkUrl ?? '', notes: previous?.notes ?? '' });
  const [errors, setErrors] = useState<SubmissionErrors>({});
  const [attempted, setAttempted] = useState(false);
  const showErrors = (found: SubmissionErrors) => {
    setErrors(found);
    document.getElementById(found.linkUrl ? linkId : notesId)?.focus();
  };
  const mutation = useSubmitMutation(application, isResubmission, onClose, showErrors);

  // <dialog>.showModal() focuses the close button; move focus to the first field once the dialog is open.
  useEffect(() => {
    const timer = window.setTimeout(() => document.getElementById(linkId)?.focus(), 0);
    return () => window.clearTimeout(timer);
  }, [linkId]);

  const change = (next: SubmissionValues) => {
    setValues(next);
    if (attempted) setErrors(validateSubmission(next));
  };

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setAttempted(true);
    const found = validateSubmission(values);
    if (hasErrors(found)) {
      showErrors(found);
      return;
    }
    setErrors({});
    mutation.mutate({ linkUrl: values.linkUrl.trim(), notes: values.notes.trim() });
  };

  return { formId, linkId, notesId, values, errors, isResubmission, isPending: mutation.isPending, change, submit };
}
