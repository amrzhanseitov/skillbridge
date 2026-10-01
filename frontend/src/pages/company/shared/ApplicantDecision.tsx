import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { toast } from 'sonner';
import { errorMessage } from '../../../api/client';
import { applicationsApi } from '../../../api/endpoints';
import type { CompanyApplicant } from '../../../api/types';
import { Button } from '../../../components/ui/Button';
import { cn } from '../../../lib/cn';
import { DeclineApplicantModal } from './DeclineApplicantModal';
import { useInvalidateCompanyData } from './useInvalidateCompanyData';

interface ApplicantDecisionProps {
  readonly applicant: CompanyApplicant;
  /** `stretch`: two equal buttons filling the row (dashboard card); `inline`: natural width, right-aligned. */
  readonly layout?: 'stretch' | 'inline';
  readonly className?: string;
}

function useDecision(applicant: CompanyApplicant, onDeclined: () => void) {
  const invalidate = useInvalidateCompanyData();
  const name = applicant.student.fullName;
  const accept = useMutation({
    mutationFn: () => applicationsApi.accept(applicant.id),
    onSuccess: () => {
      toast.success(`${name} can start working now`);
      return invalidate();
    },
    onError: (error) => toast.error(errorMessage(error)),
  });
  const decline = useMutation({
    mutationFn: (reason: string) => applicationsApi.decline(applicant.id, reason ? { reason } : {}),
    onSuccess: () => {
      onDeclined();
      toast.success(`${name}'s application was declined`);
      return invalidate();
    },
    onError: (error) => toast.error(errorMessage(error)),
  });
  return { accept, decline };
}

/** "Accept Application" + "Decline" (confirmation with optional reasons) for an application in the `applied` state. */
export function ApplicantDecision({ applicant, layout = 'stretch', className }: ApplicantDecisionProps) {
  const [confirmOpen, setConfirmOpen] = useState(false);
  const { accept, decline } = useDecision(applicant, () => setConfirmOpen(false));
  const name = applicant.student.fullName;
  const busy = accept.isPending || decline.isPending;
  const stretch = layout === 'stretch';

  return (
    <div className={cn('flex gap-2.5', stretch ? 'w-full' : 'flex-wrap justify-end', className)}>
      <Button
        size="xs"
        className={cn(stretch && 'flex-1')}
        onClick={() => accept.mutate()}
        loading={accept.isPending}
        disabled={busy}
        aria-label={`Accept Application from ${name}`}
      >
        Accept Application
      </Button>
      {/* Figma: transparent fill + 1px #E2E8F0 border (ghost variant + border keeps the card colour behind it). */}
      <Button
        variant="ghost"
        size="xs"
        className={cn('border border-line', stretch && 'flex-1')}
        onClick={() => setConfirmOpen(true)}
        disabled={busy}
        aria-label={`Decline application from ${name}`}
      >
        Decline
      </Button>
      {confirmOpen && (
        <DeclineApplicantModal
          applicant={applicant}
          busy={decline.isPending}
          onConfirm={(reason) => decline.mutate(reason)}
          onClose={() => setConfirmOpen(false)}
        />
      )}
    </div>
  );
}
