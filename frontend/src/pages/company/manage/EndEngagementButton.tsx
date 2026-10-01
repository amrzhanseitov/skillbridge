import { useMutation } from '@tanstack/react-query';
import { CircleStop } from 'lucide-react';
import { useId, useState } from 'react';
import { toast } from 'sonner';
import { errorMessage } from '../../../api/client';
import { applicationsApi } from '../../../api/endpoints';
import type { CompanyApplicant } from '../../../api/types';
import { Button } from '../../../components/ui/Button';
import { ConfirmModal } from '../../../components/ui/ConfirmModal';
import { Field, TextArea } from '../../../components/ui/FormControls';
import { END_REASON_MAX } from '../../../lib/limits';
import { validateEndReason } from '../shared/decisionForms';
import { useInvalidateCompanyData } from '../shared/useInvalidateCompanyData';

function useEndEngagement(applicant: CompanyApplicant, onDone: () => void) {
  const invalidate = useInvalidateCompanyData();
  return useMutation({
    mutationFn: (reason: string) => applicationsApi.end(applicant.id, { reason }),
    onSuccess: async () => {
      toast.success(`Engagement with ${applicant.student.fullName} ended`);
      await invalidate();
      onDone();
    },
    onError: (err) => toast.error(errorMessage(err)),
  });
}

function EndEngagementModal({ applicant, onClose }: { readonly applicant: CompanyApplicant; readonly onClose: () => void }) {
  const reasonId = useId();
  const [reason, setReason] = useState('');
  const [touched, setTouched] = useState(false);
  const mutation = useEndEngagement(applicant, onClose);
  const name = applicant.student.fullName;
  const error = validateEndReason(reason);
  const shownError = touched ? error : undefined;

  return (
    <ConfirmModal
      title={`End the engagement with ${name}?`}
      description={`The work on “${applicant.project.title}” stops and ${name} sees it as “Ended”, with your reason. This can’t be undone.`}
      confirmLabel="End engagement"
      cancelLabel="Keep working together"
      tone="danger"
      size="md"
      busy={mutation.isPending}
      onConfirm={() => {
        setTouched(true);
        if (!error) mutation.mutate(reason.trim());
      }}
      onClose={onClose}
    >
      <Field
        label="Reason"
        htmlFor={reasonId}
        error={shownError}
        hint="Required. Be specific and kind: the student reads this."
        aside={<span className="text-12 text-muted tabular-nums">{`${reason.trim().length} / ${END_REASON_MAX}`}</span>}
      >
        <TextArea
          id={reasonId}
          rows={3}
          value={reason}
          onChange={(event) => setReason(event.target.value)}
          onBlur={() => setTouched(true)}
          placeholder="e.g. Our priorities changed and we can no longer support this project."
          className="min-h-[96px]"
          invalid={Boolean(shownError)}
          disabled={mutation.isPending}
        />
      </Field>
    </ConfirmModal>
  );
}

/** "End engagement" (ghost, danger tone) for work in progress; a reason of 10–500 characters is required. */
export function EndEngagementButton({ applicant }: { readonly applicant: CompanyApplicant }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button
        variant="ghost"
        size="xs"
        className="text-danger-ink hover:bg-danger-bg hover:text-danger-ink"
        icon={<CircleStop strokeWidth={2} nonScalingStroke className="size-3.5" aria-hidden />}
        onClick={() => setOpen(true)}
        aria-label={`End engagement with ${applicant.student.fullName}`}
      >
        End engagement
      </Button>
      {open && <EndEngagementModal applicant={applicant} onClose={() => setOpen(false)} />}
    </>
  );
}
