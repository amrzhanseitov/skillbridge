import { useQuery } from '@tanstack/react-query';
import { MailOpen } from 'lucide-react';
import { useId, useState } from 'react';
import { invitationsApi, studentsApi } from '../../api/endpoints';
import { qk } from '../../api/queryKeys';
import type { StudentInvitation } from '../../api/types';
import { ButtonLink } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { EmptyState, ErrorState } from '../../components/ui/PageState';
import { AcceptInvitationDialog, DeclineInvitationDialog, type InvitationTarget } from './InvitationDialogs';
import { InvitationCard, InvitationCardSkeleton } from './InvitationCard';

type OpenDialog = { readonly kind: 'accept' | 'decline'; readonly target: InvitationTarget };

const GRID = 'grid grid-cols-1 gap-6 xl:grid-cols-2';
const SKELETONS = [0, 1] as const;

function targetOf(invitation: StudentInvitation): InvitationTarget {
  return {
    invitationId: invitation.id,
    projectTitle: invitation.project.title,
    companyName: invitation.project.company.name,
    durationWeeks: invitation.project.durationWeeks,
  };
}

/** The empty state is the main lever for opting in: it links to the Visibility section unless already on. */
function NoInvitations() {
  const profile = useQuery({ queryKey: qk.myProfile, queryFn: studentsApi.myProfile });
  const discoverable = profile.data?.visibility?.discoverable === true;
  return (
    <Card>
      <EmptyState
        icon={<MailOpen strokeWidth={2} nonScalingStroke className="size-6" aria-hidden />}
        title="No invitations yet"
        description={
          discoverable
            ? "You're open to projects. When a company invites you to one of its projects, it shows up here."
            : 'Turn on Open to projects so companies can find your profile and invite you to their projects.'
        }
        action={
          profile.isPending ? undefined : discoverable ? (
            <ButtonLink to="/projects" variant="outline" size="md">
              Browse projects
            </ButtonLink>
          ) : (
            <ButtonLink to="/profile/edit#visibility" size="md">
              Turn on Open to projects
            </ButtonLink>
          )
        }
      />
    </Card>
  );
}

interface CardGridProps {
  readonly invitations: readonly StudentInvitation[];
  readonly onOpen: (dialog: OpenDialog) => void;
}

function CardGrid({ invitations, onOpen }: CardGridProps) {
  return (
    <ul className={GRID}>
      {invitations.map((invitation) => (
        <li key={invitation.id} className="flex">
          <InvitationCard
            invitation={invitation}
            onAccept={(item) => onOpen({ kind: 'accept', target: targetOf(item) })}
            onDecline={(item) => onOpen({ kind: 'decline', target: targetOf(item) })}
          />
        </li>
      ))}
    </ul>
  );
}

function InvitationLists({ invitations, onOpen }: CardGridProps) {
  const pastId = useId();
  const current = invitations.filter((item) => item.status === 'pending' || item.status === 'accepted');
  const past = invitations.filter((item) => item.status !== 'pending' && item.status !== 'accepted');
  return (
    <div className="flex flex-col gap-10">
      {current.length > 0 && <CardGrid invitations={current} onOpen={onOpen} />}
      {past.length > 0 && (
        <section aria-labelledby={pastId} className="flex flex-col gap-4">
          <h2 id={pastId} className="text-18 font-bold text-navy">
            Past invitations
          </h2>
          <CardGrid invitations={past} onOpen={onOpen} />
        </section>
      )}
    </div>
  );
}

/**
 * The student's "Invitations" tab on My Projects: open (and just accepted) invitations first, then muted past ones.
 * Accept & start and Decline open confirmations; accepted cards offer "Say hi to {Company}".
 */
export function InvitationsPanel() {
  const query = useQuery({ queryKey: qk.myInvitations('all'), queryFn: () => invitationsApi.mine('all') });
  const [dialog, setDialog] = useState<OpenDialog | null>(null);
  const close = () => setDialog(null);

  if (query.isPending) {
    return (
      <div aria-busy>
        <p role="status" className="sr-only">
          Loading your invitations
        </p>
        <div className={GRID}>
          {SKELETONS.map((key) => (
            <InvitationCardSkeleton key={key} />
          ))}
        </div>
      </div>
    );
  }
  if (query.isError) {
    return (
      <Card>
        <ErrorState error={query.error} title="We could not load your invitations" onRetry={() => void query.refetch()} />
      </Card>
    );
  }
  if (query.data.length === 0) return <NoInvitations />;
  return (
    <>
      <InvitationLists invitations={query.data} onOpen={setDialog} />
      {dialog?.kind === 'accept' && <AcceptInvitationDialog target={dialog.target} onClose={close} />}
      {dialog?.kind === 'decline' && <DeclineInvitationDialog target={dialog.target} onClose={close} />}
    </>
  );
}
