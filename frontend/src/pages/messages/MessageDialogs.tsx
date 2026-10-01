import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useId, useState } from 'react';
import { toast } from 'sonner';
import { errorMessage } from '../../api/client';
import { messagesApi, studentsApi } from '../../api/endpoints';
import { invalidateGroup, qk } from '../../api/queryKeys';
import type { CompanySummary, ThreadMessage } from '../../api/types';
import { ConfirmModal } from '../../components/ui/ConfirmModal';
import { Field, TextArea } from '../../components/ui/FormControls';
import { REPORT_REASON_MAX } from '../../lib/limits';

interface ReportDialogProps {
  readonly message: ThreadMessage;
  readonly onClose: () => void;
}

/** Reports a message from the other side (idempotent per reporter) with an optional reason. */
export function ReportMessageDialog({ message, onClose }: ReportDialogProps) {
  const [reason, setReason] = useState('');
  const reasonId = useId();
  const report = useMutation({
    mutationFn: () => messagesApi.report(message.id, { reason: reason.trim() }),
    onSuccess: () => {
      toast.success('Thanks for letting us know. We will review this message.');
      onClose();
    },
    onError: (error) => toast.error(errorMessage(error)),
  });
  return (
    <ConfirmModal
      title="Report this message?"
      description="Our team reviews every report. The other side is not told who reported them."
      confirmLabel="Report message"
      tone="danger"
      size="md"
      busy={report.isPending}
      onConfirm={() => report.mutate()}
      onClose={onClose}
    >
      <Field label="What's wrong? (optional)" htmlFor={reasonId} hint={`${reason.length} / ${REPORT_REASON_MAX}`}>
        <TextArea
          id={reasonId}
          rows={3}
          maxLength={REPORT_REASON_MAX}
          value={reason}
          onChange={(event) => setReason(event.target.value)}
          placeholder="For example: asks for money or a password"
        />
      </Field>
    </ConfirmModal>
  );
}

interface BlockDialogProps {
  readonly company: CompanySummary;
  readonly applicationId: string;
  readonly onClose: () => void;
}

/** Student side: blocks the company (it can no longer find, invite or message them); the thread becomes read-only. */
export function BlockCompanyDialog({ company, applicationId, onClose }: BlockDialogProps) {
  const queryClient = useQueryClient();
  const block = useMutation({
    mutationFn: () => studentsApi.blockCompany(company.id),
    onSuccess: async () => {
      toast.success(`${company.name} is blocked`);
      onClose();
      await Promise.all([
        invalidateGroup(queryClient, 'visibility'),
        queryClient.invalidateQueries({ queryKey: qk.messages }),
        queryClient.invalidateQueries({ queryKey: qk.thread(applicationId) }),
      ]);
    },
    onError: (error) => toast.error(errorMessage(error)),
  });
  return (
    <ConfirmModal
      title={`Block ${company.name}?`}
      description={`${company.name} won't be able to find you, invite you or message you, and this conversation closes. They are not told. You can unblock them in Edit profile → Visibility.`}
      confirmLabel={`Block ${company.name}`}
      tone="danger"
      busy={block.isPending}
      onConfirm={() => block.mutate()}
      onClose={onClose}
    />
  );
}
