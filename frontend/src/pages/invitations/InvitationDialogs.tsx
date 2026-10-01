import { useId, useState } from 'react';
import type { InvitationDeclineReason, MyApplication } from '../../api/types';
import { ChoiceChips } from '../../components/ui/ChoiceChips';
import { ConfirmModal } from '../../components/ui/ConfirmModal';
import { addDaysIso } from '../../lib/dates';
import { formatDate, formatWeeksLower, todayIso } from '../../lib/format';
import { DECLINE_REASON_OPTIONS } from './invitationCopy';
import { useAcceptInvitation, useDeclineInvitation } from './useInvitationActions';

/** The student's confirmations: Accept & start (shows the due date) and Decline (reason chips + block). */

export interface InvitationTarget {
  readonly invitationId: string;
  readonly projectTitle: string;
  readonly companyName: string;
  readonly durationWeeks?: number;
}

interface AcceptDialogProps {
  readonly target: InvitationTarget;
  readonly onClose: () => void;
  readonly onAccepted?: (application: MyApplication) => void;
}

function dueLine(durationWeeks: number | undefined): string {
  if (!durationWeeks) return 'The work starts today.';
  const due = addDaysIso(todayIso(), durationWeeks * 7);
  return `The work starts today and is due ${formatDate(due)} (${formatWeeksLower(durationWeeks)}).`;
}

export function AcceptInvitationDialog({ target, onClose, onAccepted }: AcceptDialogProps) {
  const accept = useAcceptInvitation((application) => {
    onAccepted?.(application);
    onClose();
  });
  return (
    <ConfirmModal
      title={`Start ${target.projectTitle}?`}
      description={`You join ${target.companyName} right away, no application needed. ${dueLine(target.durationWeeks)}`}
      confirmLabel="Accept & start"
      busy={accept.isPending}
      onConfirm={() => accept.mutate(target)}
      onClose={onClose}
    />
  );
}

interface DeclineDialogProps {
  readonly target: InvitationTarget;
  readonly onClose: () => void;
}

export function DeclineInvitationDialog({ target, onClose }: DeclineDialogProps) {
  const [reason, setReason] = useState<InvitationDeclineReason | null>(null);
  const [blockCompany, setBlockCompany] = useState(false);
  const blockId = useId();
  const decline = useDeclineInvitation(onClose);
  const submit = () =>
    decline.mutate({
      invitationId: target.invitationId,
      input: reason ? { reason, blockCompany } : { blockCompany },
    });
  return (
    <ConfirmModal
      title="Decline this invitation?"
      description={`${target.companyName} will see that you declined ${target.projectTitle}. A reason helps them, but it's optional.`}
      confirmLabel="Decline invitation"
      tone="danger"
      size="md"
      busy={decline.isPending}
      onConfirm={submit}
      onClose={onClose}
    >
      <div className="flex flex-col gap-5">
        <div className="flex flex-col gap-2.5">
          <span className="text-14 font-semibold text-navy">Reason (optional)</span>
          <ChoiceChips label="Reason" options={DECLINE_REASON_OPTIONS} value={reason} onChange={setReason} disabled={decline.isPending} />
        </div>
        <div className="flex items-start gap-2.5">
          <input
            id={blockId}
            type="checkbox"
            checked={blockCompany}
            onChange={(event) => setBlockCompany(event.target.checked)}
            disabled={decline.isPending}
            aria-describedby={`${blockId}-hint`}
            className="mt-0.5 size-[18px] shrink-0 cursor-pointer rounded border-line accent-navy"
          />
          <div className="flex flex-col gap-1">
            <label htmlFor={blockId} className="cursor-pointer text-14 font-medium text-ink">
              Don't let {target.companyName} invite me again
            </label>
            <p id={`${blockId}-hint`} className="text-12 leading-[1.5] text-muted">
              They won't be told. You can unblock them in Edit profile → Visibility.
            </p>
          </div>
        </div>
      </div>
    </ConfirmModal>
  );
}
