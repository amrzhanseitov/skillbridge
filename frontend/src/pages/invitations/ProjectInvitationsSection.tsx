import { useQuery } from '@tanstack/react-query';
import { useId, useState } from 'react';
import { Link } from 'react-router';
import { invitationsApi } from '../../api/endpoints';
import { qk } from '../../api/queryKeys';
import type { CompanyInvitation, InvitationStatus } from '../../api/types';
import { Avatar } from '../../components/ui/Avatar';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { ConfirmModal } from '../../components/ui/ConfirmModal';
import { ErrorState } from '../../components/ui/PageState';
import { Pill, type PillTone } from '../../components/ui/Pill';
import { PlainText } from '../../components/ui/PlainText';
import { cn } from '../../lib/cn';
import { formatShortDate } from '../../lib/format';
import { DECLINE_REASON_LABEL, quotaLine } from './invitationCopy';
import { useCancelInvitation } from './useInvitationActions';

export interface ProjectInvitationsSectionProps {
  readonly projectId: string;
  readonly className?: string;
}

/** The project page lists these; accepted ones are applicants already, cancelled ones were withdrawn. */
const SHOWN: readonly InvitationStatus[] = ['pending', 'declined', 'expired'];

interface StatusLook {
  readonly label: string;
  readonly tone: PillTone;
}

const EXPIRED_LOOK: StatusLook = { label: 'Expired', tone: 'gray' };
const STATUS_LOOK: Partial<Record<InvitationStatus, StatusLook>> = {
  pending: { label: 'Pending', tone: 'info' },
  declined: { label: 'Declined', tone: 'danger' },
  expired: EXPIRED_LOOK,
};

function RowDetail({ invitation }: { readonly invitation: CompanyInvitation }) {
  if (invitation.status === 'pending') {
    return (
      <span className="text-12 text-muted">
        Invited {formatShortDate(invitation.createdAt)} · Expires {formatShortDate(invitation.expiresOn)}
      </span>
    );
  }
  if (invitation.status === 'declined') {
    return (
      <span className="text-12 text-muted">
        {invitation.declineReason ? `Reason: ${DECLINE_REASON_LABEL[invitation.declineReason]}` : 'No reason given'}
      </span>
    );
  }
  return <span className="text-12 text-muted">Invited {formatShortDate(invitation.createdAt)} · no answer</span>;
}

interface InvitedRowProps {
  readonly invitation: CompanyInvitation;
  readonly onCancel: (invitation: CompanyInvitation) => void;
}

function InvitedRow({ invitation, onCancel }: InvitedRowProps) {
  const { student } = invitation;
  const look = STATUS_LOOK[invitation.status] ?? EXPIRED_LOOK;
  const subtitle = [student.headline, student.university].filter(Boolean).join(' · ');
  return (
    <li className="flex flex-col gap-3 border-b border-line py-4 first:pt-0 last:border-b-0 last:pb-0 sm:flex-row sm:items-center sm:gap-4">
      <div className="flex min-w-0 flex-1 items-start gap-3">
        <Avatar name={student.fullName} src={student.avatarUrl} size={40} />
        <div className="flex min-w-0 flex-col gap-1">
          <div className="flex flex-wrap items-center gap-2">
            <Link to={`/students/${student.id}/passport`} className="text-15 font-bold text-navy hover:underline">
              {student.fullName}
            </Link>
            <Pill tone={look.tone} className="px-2.5 py-1 text-11">
              {look.label}
            </Pill>
          </div>
          {subtitle && <span className="truncate text-13 text-body">{subtitle}</span>}
          <RowDetail invitation={invitation} />
          {invitation.message && (
            <PlainText as="p" text={invitation.message} className="line-clamp-2 text-13 leading-[1.5] text-body" />
          )}
        </div>
      </div>
      {invitation.status === 'pending' && (
        <Button
          variant="secondary"
          size="xs"
          className="self-start sm:self-center"
          aria-label={`Cancel invitation for ${student.fullName}`}
          onClick={() => onCancel(invitation)}
        >
          Cancel
        </Button>
      )}
    </li>
  );
}

function CancelDialog({ invitation, onClose }: { readonly invitation: CompanyInvitation; readonly onClose: () => void }) {
  const cancel = useCancelInvitation(onClose);
  const name = invitation.student.fullName;
  return (
    <ConfirmModal
      title="Cancel this invitation?"
      description={`${name} will see it as withdrawn. You can re-invite a student to the same project only once.`}
      confirmLabel="Cancel invitation"
      cancelLabel="Keep it"
      tone="danger"
      busy={cancel.isPending}
      onConfirm={() => cancel.mutate({ invitationId: invitation.id, studentName: name })}
      onClose={onClose}
    />
  );
}

/** Company project page: the "Invited" group (pending, declined, expired) with Cancel and decline reasons. */
export function ProjectInvitationsSection({ projectId, className }: ProjectInvitationsSectionProps) {
  const headingId = useId();
  const [cancelling, setCancelling] = useState<CompanyInvitation | null>(null);
  const query = useQuery({
    queryKey: qk.companyInvitations({ projectId }),
    queryFn: () => invitationsApi.companyList({ projectId }),
  });
  const items = (query.data?.items ?? []).filter((item) => SHOWN.includes(item.status));
  if (query.isError) {
    return (
      <Card className={cn('p-2', className)}>
        <ErrorState error={query.error} title="We could not load the invited students" onRetry={() => void query.refetch()} className="min-h-0 py-6" />
      </Card>
    );
  }
  if (!query.data || items.length === 0) return null;
  return (
    <section aria-labelledby={headingId} className={cn('flex flex-col gap-4', className)}>
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
        <div className="flex items-center gap-2.5">
          <h2 id={headingId} className="text-18 font-bold text-navy">
            Invited
          </h2>
          <span className="rounded-full bg-tag px-2.5 py-0.5 text-12 font-semibold text-tag-ink tabular-nums">{items.length}</span>
        </div>
        <span className="text-13 text-muted tabular-nums">{quotaLine(query.data.quota)}</span>
      </div>
      <Card className="p-5 sm:p-6">
        <ul>
          {items.map((invitation) => (
            <InvitedRow key={invitation.id} invitation={invitation} onCancel={setCancelling} />
          ))}
        </ul>
      </Card>
      {cancelling && <CancelDialog invitation={cancelling} onClose={() => setCancelling(null)} />}
    </section>
  );
}
