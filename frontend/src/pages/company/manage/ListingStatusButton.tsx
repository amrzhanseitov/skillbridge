import { Lock, LockOpen } from 'lucide-react';
import { useId, useState } from 'react';
import type { ProjectDetails, UpdateProjectInput } from '../../../api/types';
import { Button } from '../../../components/ui/Button';
import { ConfirmModal } from '../../../components/ui/ConfirmModal';
import { todayIso } from '../../../lib/format';
import { DeadlineModal } from '../shared/DeadlineModal';
import { useUpdateListing } from '../shared/useUpdateListing';

function applicantsWord(count: number): string {
  return `${count} pending ${count === 1 ? 'applicant' : 'applicants'}`;
}

function successMessage(input: UpdateProjectInput, pendingCount: number): string {
  if (input.status === 'open') return 'Listing reopened';
  return input.declinePending ? `Listing closed · ${applicantsWord(pendingCount)} declined` : 'Listing closed';
}

interface CloseListingModalProps {
  readonly title: string;
  readonly pendingCount: number;
  readonly busy: boolean;
  readonly onConfirm: (declinePending: boolean) => void;
  readonly onClose: () => void;
}

function CloseListingModal({ title, pendingCount, busy, onConfirm, onClose }: CloseListingModalProps) {
  const checkboxId = useId();
  const [declinePending, setDeclinePending] = useState(false);
  return (
    <ConfirmModal
      title="Close this listing?"
      description={
        <>
          “{title}” will be hidden from the marketplace and students can no longer apply. You can reopen it at any time.
        </>
      }
      confirmLabel="Close listing"
      cancelLabel="Keep it open"
      busy={busy}
      onConfirm={() => onConfirm(declinePending)}
      onClose={onClose}
    >
      {pendingCount > 0 && (
        <div className="flex items-start gap-3 rounded-lg border border-line bg-page p-[15px]">
          <input
            id={checkboxId}
            type="checkbox"
            checked={declinePending}
            onChange={(event) => setDeclinePending(event.target.checked)}
            disabled={busy}
            className="mt-0.5 size-4 shrink-0 cursor-pointer accent-navy"
          />
          <label htmlFor={checkboxId} className="flex cursor-pointer flex-col gap-1">
            <span className="text-14 font-semibold text-navy">Also decline {applicantsWord(pendingCount)}</span>
            <span className="text-13 text-body">They are told the position has been filled. Otherwise they keep waiting.</span>
          </label>
        </div>
      )}
    </ConfirmModal>
  );
}

interface ListingStatusButtonProps {
  readonly project: Pick<ProjectDetails, 'id' | 'title' | 'status' | 'deadline'>;
  /** Applications still waiting for a decision (offered for "Also decline" when closing). */
  readonly pendingCount: number;
}

/** "Close listing" (asks first, optionally declining pending applicants) / "Reopen listing" (asks for a new deadline if it passed). */
export function ListingStatusButton({ project, pendingCount }: ListingStatusButtonProps) {
  const [dialog, setDialog] = useState<'close' | 'reopen' | null>(null);
  const isOpen = project.status === 'open';
  const mutation = useUpdateListing(project.id, {
    successMessage: (_updated, input) => successMessage(input, pendingCount),
    onSuccess: () => setDialog(null),
  });

  const reopen = () => {
    if (project.deadline < todayIso()) setDialog('reopen');
    else mutation.mutate({ status: 'open' });
  };

  return (
    <>
      <Button
        variant="secondary"
        size="md"
        loading={mutation.isPending && dialog === null}
        disabled={mutation.isPending}
        icon={isOpen ? <Lock strokeWidth={2} nonScalingStroke className="size-4" aria-hidden /> : <LockOpen strokeWidth={2} nonScalingStroke className="size-4" aria-hidden />}
        onClick={() => (isOpen ? setDialog('close') : reopen())}
      >
        {isOpen ? 'Close listing' : 'Reopen listing'}
      </Button>
      {dialog === 'close' && (
        <CloseListingModal
          title={project.title}
          pendingCount={pendingCount}
          busy={mutation.isPending}
          onConfirm={(declinePending) => mutation.mutate(declinePending ? { status: 'closed', declinePending } : { status: 'closed' })}
          onClose={() => setDialog(null)}
        />
      )}
      {dialog === 'reopen' && (
        <DeadlineModal
          title="Reopen with a new deadline"
          description="The application deadline of this listing has passed. Pick a new one to reopen it."
          confirmLabel="Reopen listing"
          currentDeadline={project.deadline}
          busy={mutation.isPending}
          onConfirm={(deadline) => mutation.mutate({ status: 'open', deadline })}
          onClose={() => setDialog(null)}
        />
      )}
    </>
  );
}
