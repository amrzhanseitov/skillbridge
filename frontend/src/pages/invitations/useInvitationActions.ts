import { type QueryClient, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { CSSProperties } from 'react';
import { useNavigate } from 'react-router';
import { toast } from 'sonner';
import { errorMessage } from '../../api/client';
import { invitationsApi } from '../../api/endpoints';
import { invalidateGroup, qk } from '../../api/queryKeys';
import type {
  CompanyInvitation,
  CompanyInvitationList,
  DeclineInvitationInput,
  MyApplication,
  StudentInvitation,
} from '../../api/types';
import { useAuth } from '../../auth/useAuth';
import { conversationPath } from './invitationCopy';

/** Data hooks of the invitation widgets: the student's pending list and the accept / decline / cancel mutations. */

/** The signed-in student's pending, not expired invitations; never fetched for companies or visitors. */
export function usePendingInvitations(): readonly StudentInvitation[] {
  const { user } = useAuth();
  const query = useQuery({
    queryKey: qk.myInvitations('pending'),
    queryFn: () => invitationsApi.mine('pending'),
    enabled: user?.role === 'student',
  });
  return query.data ?? [];
}

type StudentPatch = Pick<StudentInvitation, 'status'> & Partial<Pick<StudentInvitation, 'applicationId'>>;

/** Shows the student's answer at once (the 'all' list updated, the 'pending' list without it); a refetch follows. */
function patchStudentLists(queryClient: QueryClient, invitationId: string, patch: StudentPatch): void {
  const respondedAt = new Date().toISOString();
  queryClient.setQueryData<StudentInvitation[]>(qk.myInvitations('all'), (list) =>
    list?.map((item) => (item.id === invitationId ? { ...item, ...patch, respondedAt } : item)),
  );
  queryClient.setQueryData<StudentInvitation[]>(qk.myInvitations('pending'), (list) =>
    list?.filter((item) => item.id !== invitationId),
  );
}

function patchCompanyLists(queryClient: QueryClient, invitation: CompanyInvitation): void {
  queryClient.setQueriesData<CompanyInvitationList>({ queryKey: [...qk.invitations, 'company'] }, (list) =>
    list ? { ...list, items: list.items.map((item) => (item.id === invitation.id ? invitation : item)) } : list,
  );
}

async function refreshAfterError(queryClient: QueryClient, error: unknown): Promise<void> {
  toast.error(errorMessage(error));
  // e.g. it expired or the listing closed meanwhile: show the current state.
  await invalidateGroup(queryClient, 'invitation');
}

/** The toast's "Say hi" button in the navy of our primary buttons (sonner's default is black). */
const TOAST_ACTION_STYLE: CSSProperties = {
  background: 'var(--color-navy)',
  color: 'var(--color-white, #fff)',
  fontWeight: 600,
  borderRadius: 6,
};

export interface AcceptVariables {
  readonly invitationId: string;
  readonly projectTitle: string;
  readonly companyName: string;
}

/**
 * Accept & start: the application starts `in_progress` at once. The toast carries the next step ("Say hi to
 * {Company}" opens the conversation), so it stays reachable even when the accepting surface goes away on refetch.
 */
export function useAcceptInvitation(onAccepted?: (application: MyApplication) => void) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  return useMutation({
    mutationFn: ({ invitationId }: AcceptVariables) => invitationsApi.accept(invitationId),
    onSuccess: async (application, { invitationId, projectTitle, companyName }) => {
      toast.success(`You're in! ${projectTitle} has started`, {
        action: { label: `Say hi to ${companyName}`, onClick: () => void navigate(conversationPath(application.id)) },
        actionButtonStyle: TOAST_ACTION_STYLE,
      });
      patchStudentLists(queryClient, invitationId, { status: 'accepted', applicationId: application.id });
      onAccepted?.(application);
      await invalidateGroup(queryClient, 'invitation');
    },
    onError: (error) => refreshAfterError(queryClient, error),
  });
}

export interface DeclineVariables {
  readonly invitationId: string;
  readonly input: DeclineInvitationInput;
}

export function useDeclineInvitation(onDeclined?: () => void) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ invitationId, input }: DeclineVariables) => invitationsApi.decline(invitationId, input),
    onSuccess: async (_invitation, { invitationId }) => {
      toast.success('Invitation declined');
      patchStudentLists(queryClient, invitationId, { status: 'declined' });
      onDeclined?.();
      await invalidateGroup(queryClient, 'invitation');
    },
    onError: (error) => refreshAfterError(queryClient, error),
  });
}

export interface CancelVariables {
  readonly invitationId: string;
  readonly studentName: string;
}

export function useCancelInvitation(onCancelled?: () => void) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ invitationId }: CancelVariables) => invitationsApi.cancel(invitationId),
    onSuccess: async (invitation, { studentName }) => {
      toast.success(`Invitation to ${studentName} cancelled`);
      patchCompanyLists(queryClient, invitation);
      onCancelled?.();
      await invalidateGroup(queryClient, 'invitation');
    },
    onError: (error) => refreshAfterError(queryClient, error),
  });
}
