import { useMutation } from '@tanstack/react-query';
import { useId, useState } from 'react';
import { toast } from 'sonner';
import { errorMessage, isApiError } from '../../api/client';
import { applicationsApi } from '../../api/endpoints';
import type { MyApplication } from '../../api/types';
import { Button } from '../../components/ui/Button';
import { Field, TextArea } from '../../components/ui/FormControls';
import { Modal } from '../../components/ui/Modal';
import { cn } from '../../lib/cn';
import { LEAVE_REASON_MAX } from '../../lib/limits';
import { ProjectSummaryLine } from './ProjectSummaryLine';
import { useRefreshAfterApplicationChange } from './useRefreshAfterApplicationChange';

interface LeaveProjectDialogProps {
  readonly application: MyApplication;
  readonly onClose: () => void;
}

export const LEAVE_REASON_TOO_LONG = `Keep the reason under ${LEAVE_REASON_MAX} characters.`;

interface LeaveForm {
  readonly reasonId: string;
  readonly reason: string;
  readonly error: string | undefined;
  readonly isPending: boolean;
  readonly change: (value: string) => void;
  readonly confirm: () => void;
}

/** The optional reason (0–500 chars, checked before sending) and the leave request. */
function useLeaveForm(application: MyApplication, onClose: () => void): LeaveForm {
  const reasonId = useId();
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string | undefined>();
  const refresh = useRefreshAfterApplicationChange();

  const mutation = useMutation({
    mutationFn: (input: { reason: string }) => applicationsApi.leave(application.id, input),
    onSuccess: async () => {
      await refresh();
      toast.success('You left the project', { description: application.project.title });
      onClose();
    },
    onError: (err) => {
      const fieldError = isApiError(err) ? err.fieldError('reason') : undefined;
      if (fieldError) setError(fieldError);
      else toast.error(errorMessage(err));
    },
  });

  const change = (value: string) => {
    setReason(value);
    if (error && value.trim().length <= LEAVE_REASON_MAX) setError(undefined);
  };

  const confirm = () => {
    if (reason.trim().length > LEAVE_REASON_MAX) {
      setError(LEAVE_REASON_TOO_LONG);
      document.getElementById(reasonId)?.focus();
      return;
    }
    mutation.mutate({ reason: reason.trim() });
  };

  return { reasonId, reason, error, isPending: mutation.isPending, change, confirm };
}

/** Styled like WithdrawDialog: leaving work in progress (→ "Left"), with an optional reason for the company. */
export function LeaveProjectDialog({ application, onClose }: LeaveProjectDialogProps) {
  const form = useLeaveForm(application, onClose);
  const companyName = application.project.company.name;
  const length = form.reason.trim().length;

  return (
    <Modal
      open
      onClose={onClose}
      size="sm"
      busy={form.isPending}
      title="Leave this project?"
      description={`${companyName} will be notified. The project stays in your list as "Left" and no skills are verified for it.`}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={form.isPending}>
            Cancel
          </Button>
          <Button variant="danger" loading={form.isPending} onClick={form.confirm}>
            Leave project
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-5">
        <ProjectSummaryLine project={application.project} />
        <Field
          label="Reason (optional)"
          htmlFor={form.reasonId}
          error={form.error}
          hint={`Shared with ${companyName}.`}
          aside={
            <span className={cn('text-12 tabular-nums', length > LEAVE_REASON_MAX ? 'text-danger-ink' : 'text-muted')}>
              {length} / {LEAVE_REASON_MAX}
            </span>
          }
        >
          <TextArea
            id={form.reasonId}
            rows={3}
            placeholder="For example: exams came up and I can't give it the time it needs."
            value={form.reason}
            invalid={Boolean(form.error)}
            onChange={(event) => form.change(event.target.value)}
          />
        </Field>
      </div>
    </Modal>
  );
}
