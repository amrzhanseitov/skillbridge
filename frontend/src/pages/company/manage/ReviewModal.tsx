import { useMutation } from '@tanstack/react-query';
import { ArrowLeft, BadgeCheck, MessageSquareWarning, Send } from 'lucide-react';
import { useId, useState } from 'react';
import { toast } from 'sonner';
import { errorMessage, isApiError } from '../../../api/client';
import { applicationsApi } from '../../../api/endpoints';
import type { CompanyApplicant, ReviewInput } from '../../../api/types';
import { Button } from '../../../components/ui/Button';
import { Modal } from '../../../components/ui/Modal';
import { revisionsLeft } from '../shared/decisionForms';
import { useInvalidateCompanyData } from '../shared/useInvalidateCompanyData';
import { ChangeRequestForm } from './ChangeRequestForm';
import { VerifyForm } from './VerifyForm';
import { serverReviewErrors } from './reviewForm';

type ReviewMode = 'review' | 'changes';

const ICON = 'size-4';

function useReviewActions(applicant: CompanyApplicant, onClose: () => void) {
  const invalidate = useInvalidateCompanyData();
  const name = applicant.student.fullName;
  const review = useMutation({
    mutationFn: (input: ReviewInput) => applicationsApi.review(applicant.id, input),
    onSuccess: async () => {
      toast.success(`Skills verified for ${name}`);
      await invalidate();
      onClose();
    },
    onError: (error) => {
      const fieldErrors = isApiError(error) && Object.keys(serverReviewErrors(error.details)).length > 0;
      if (!fieldErrors) toast.error(errorMessage(error));
    },
  });
  const requestChanges = useMutation({
    mutationFn: (note: string) => applicationsApi.requestChanges(applicant.id, { note }),
    onSuccess: async () => {
      toast.success(`Change request sent to ${name}`);
      await invalidate();
      onClose();
    },
    onError: (error) => {
      if (!(isApiError(error) && error.fieldError('note'))) toast.error(errorMessage(error));
    },
  });
  return { review, requestChanges };
}

type ReviewActions = ReturnType<typeof useReviewActions>;

interface DialogProps {
  readonly applicant: CompanyApplicant;
  readonly actions: ReviewActions;
  readonly busy: boolean;
  readonly onClose: () => void;
}

function dialogDescription(applicant: CompanyApplicant) {
  return (
    <>
      {applicant.student.fullName} · {applicant.project.title}
    </>
  );
}

function ChangesDialog({ applicant, actions, busy, onClose, onBack }: DialogProps & { readonly onBack: () => void }) {
  const formId = useId();
  const { requestChanges } = actions;
  const footer = (
    <>
      <Button variant="secondary" onClick={onBack} disabled={busy} icon={<ArrowLeft strokeWidth={2} nonScalingStroke className={ICON} aria-hidden />}>
        Back to review
      </Button>
      <Button type="submit" form={formId} loading={requestChanges.isPending} icon={<Send strokeWidth={2} nonScalingStroke className={ICON} aria-hidden />}>
        Send request
      </Button>
    </>
  );
  return (
    <Modal open onClose={onClose} title="Request changes" description={dialogDescription(applicant)} busy={busy} footer={footer}>
      <ChangeRequestForm
        id={formId}
        applicant={applicant}
        serverError={requestChanges.error}
        onSubmit={(note) => requestChanges.mutate(note)}
      />
    </Modal>
  );
}

function VerifyDialog({ applicant, actions, busy, onClose, onRequestChanges }: DialogProps & { readonly onRequestChanges: () => void }) {
  const formId = useId();
  const { review } = actions;
  const canRequestChanges = revisionsLeft(applicant.revisionCount) > 0;
  const footer = (
    <>
      <Button
        variant="secondary"
        className="sm:mr-auto"
        onClick={onRequestChanges}
        disabled={busy || !canRequestChanges}
        title={canRequestChanges ? undefined : 'You already requested changes twice'}
        icon={<MessageSquareWarning strokeWidth={2} nonScalingStroke className={ICON} aria-hidden />}
      >
        Request changes
      </Button>
      <Button variant="secondary" onClick={onClose} disabled={busy}>
        Cancel
      </Button>
      <Button type="submit" form={formId} loading={review.isPending} icon={<BadgeCheck strokeWidth={2} nonScalingStroke className={ICON} aria-hidden />}>
        Verify skills
      </Button>
    </>
  );
  return (
    <Modal open onClose={onClose} title="Review & verify skills" description={dialogDescription(applicant)} busy={busy} footer={footer}>
      <VerifyForm id={formId} applicant={applicant} serverError={review.error} onSubmit={(input) => review.mutate(input)} />
      {!canRequestChanges && (
        <p className="mt-4 text-12 text-muted">
          No revisions left: you already requested changes twice, so please review the work as it is.
        </p>
      )}
    </Modal>
  );
}

interface ReviewModalProps {
  readonly applicant: CompanyApplicant;
  readonly onClose: () => void;
}

/**
 * "Review & Verify" dialog for a submitted application, with a secondary "Request changes" mode (at most 2 rounds)
 * that swaps the body for the change note. Render only while open.
 */
export function ReviewModal({ applicant, onClose }: ReviewModalProps) {
  const [mode, setMode] = useState<ReviewMode>('review');
  const actions = useReviewActions(applicant, onClose);
  const busy = actions.review.isPending || actions.requestChanges.isPending;
  const props = { applicant, actions, busy, onClose };
  return mode === 'changes' ? (
    <ChangesDialog {...props} onBack={() => setMode('review')} />
  ) : (
    <VerifyDialog {...props} onRequestChanges={() => setMode('changes')} />
  );
}
