import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { MailPlus } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { toast } from 'sonner';
import { errorMessage } from '../../api/client';
import { invitationsApi } from '../../api/endpoints';
import { invalidateGroup, qk } from '../../api/queryKeys';
import type { CompanyInvitation, InvitationDeclineReason, InvitationQuota, InvitationStatus } from '../../api/types';
import { Avatar } from '../../components/ui/Avatar';
import { Button, ButtonLink } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { ConfirmModal } from '../../components/ui/ConfirmModal';
import { EmptyState, ErrorState, PageLoader } from '../../components/ui/PageState';
import { Pill, type PillTone } from '../../components/ui/Pill';
import { PlainText } from '../../components/ui/PlainText';
import { OUTLINE_STROKE } from '../../lib/figma';
import { formatDate, formatRelativeTime } from '../../lib/format';

/** Company-wide invitations for the Talent "Invited (N)" tab (the endpoints belong to the invitations track). */
export function useCompanyInvitations() {
  return useQuery({ queryKey: qk.companyInvitations({}), queryFn: () => invitationsApi.companyList() });
}

const STATUS: Record<InvitationStatus, { readonly label: string; readonly tone: PillTone }> = {
  pending: { label: 'Pending', tone: 'info' },
  accepted: { label: 'Accepted', tone: 'success' },
  declined: { label: 'Declined', tone: 'danger' },
  cancelled: { label: 'Cancelled', tone: 'gray' },
  expired: { label: 'Expired', tone: 'warning' },
};

const DECLINE_REASON: Record<InvitationDeclineReason, string> = {
  busy: 'Too busy right now',
  not_interested: 'Not interested',
  skills_mismatch: 'Skills do not match',
  other: 'Other reason',
};

function statusDetail(invitation: CompanyInvitation): string {
  if (invitation.status === 'pending') return `Expires ${formatDate(invitation.expiresOn)}`;
  if (invitation.status === 'declined' && invitation.declineReason) return DECLINE_REASON[invitation.declineReason];
  if (invitation.respondedAt) return formatRelativeTime(invitation.respondedAt);
  return '';
}

function QuotaLine({ quota }: { readonly quota: InvitationQuota }) {
  const daily = quota.dailyLimit === null ? null : `${quota.sentLast24h} of ${quota.dailyLimit} sent in the last 24 h`;
  return (
    <p className="text-14 text-body">
      <span className="font-semibold text-navy">
        {quota.pending} of {quota.limit}
      </span>{' '}
      pending invitations{daily ? ` · ${daily}` : ''}
    </p>
  );
}

interface InvitationRowProps {
  readonly invitation: CompanyInvitation;
  readonly onCancel: (invitation: CompanyInvitation) => void;
}

function InvitationRow({ invitation, onCancel }: InvitationRowProps) {
  const { student, project } = invitation;
  const status = STATUS[invitation.status];
  const detail = statusDetail(invitation);
  return (
    <li className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:gap-4 sm:px-6">
      <div className="flex min-w-0 flex-1 items-start gap-3">
        <Avatar name={student.fullName} src={student.avatarUrl} size={40} />
        <div className="flex min-w-0 flex-col gap-1">
          <p className="text-14 text-body">
            <Link to={`/students/${student.id}/passport`} className="font-semibold text-navy hover:underline">
              {student.fullName}
            </Link>{' '}
            to{' '}
            <Link to={`/company/projects/${project.id}`} className="font-medium text-navy hover:underline">
              {project.title}
            </Link>
          </p>
          <p className="text-12 text-muted">Sent {formatRelativeTime(invitation.createdAt)}</p>
          {invitation.message && (
            <PlainText as="p" text={invitation.message} className="line-clamp-2 text-13 leading-[1.5] text-body" />
          )}
        </div>
      </div>
      <div className="flex shrink-0 flex-wrap items-center gap-3 pl-[52px] sm:pl-0">
        <div className="flex flex-col items-start gap-1 sm:items-end">
          <Pill tone={status.tone}>{status.label}</Pill>
          {detail && <span className="text-12 text-muted">{detail}</span>}
        </div>
        {invitation.status === 'pending' && (
          <Button variant="secondary" size="sm" onClick={() => onCancel(invitation)} aria-label={`Cancel invitation for ${student.fullName}`}>
            Cancel
          </Button>
        )}
      </div>
    </li>
  );
}

function useCancelInvitation(onDone: () => void) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (invitation: CompanyInvitation) => invitationsApi.cancel(invitation.id),
    onSuccess: (_result, invitation) => {
      toast.success(`Invitation for ${invitation.student.fullName} cancelled`);
      onDone();
      return invalidateGroup(queryClient, 'invitation');
    },
    onError: (error) => toast.error(errorMessage(error, 'Could not cancel the invitation')),
  });
}

/** The Invited tab: every invitation of the company with its status, expiry and a Cancel action. */
export function InvitedPanel() {
  const list = useCompanyInvitations();
  const [pending, setPending] = useState<CompanyInvitation | null>(null);
  const cancel = useCancelInvitation(() => setPending(null));

  if (list.isPending) return <PageLoader className="min-h-[240px]" />;
  if (list.isError) {
    return (
      <Card>
        <ErrorState error={list.error} title="We could not load your invitations" onRetry={() => void list.refetch()} />
      </Card>
    );
  }
  const { items, quota } = list.data;
  if (items.length === 0) {
    return (
      <Card>
        <EmptyState
          icon={<MailPlus className="size-6" aria-hidden />}
          title="No invitations yet"
          description="Invite students from Search or your Shortlist. Their answers show up here."
          action={
            <ButtonLink to={{ search: '' }} variant="outline" size="md" className={OUTLINE_STROKE}>
              Find students
            </ButtonLink>
          }
        />
      </Card>
    );
  }
  return (
    <div className="flex flex-col gap-4">
      <QuotaLine quota={quota} />
      <Card>
        <ul aria-label="Invitations" className="divide-y divide-line">
          {items.map((invitation) => (
            <InvitationRow key={invitation.id} invitation={invitation} onCancel={setPending} />
          ))}
        </ul>
      </Card>
      {pending && (
        <ConfirmModal
          title="Cancel this invitation?"
          description={`${pending.student.fullName} will see it as withdrawn by your company. You can re-invite them to the same project once.`}
          confirmLabel="Cancel invitation"
          cancelLabel="Keep it"
          tone="danger"
          busy={cancel.isPending}
          onConfirm={() => cancel.mutate(pending)}
          onClose={() => setPending(null)}
        />
      )}
    </div>
  );
}
