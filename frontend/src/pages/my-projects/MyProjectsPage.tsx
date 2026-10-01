import { useQuery } from '@tanstack/react-query';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router';
import { applicationsApi } from '../../api/endpoints';
import { qk } from '../../api/queryKeys';
import type { MyApplication, MyApplicationsTab } from '../../api/types';
import { PageContainer } from '../../components/layout/PageContainer';
import { useDocumentTitle } from '../../lib/useDocumentTitle';
import { InvitationsPanel, usePendingInvitationCount } from '../invitations/widgets';
import { ApplicationList } from './ApplicationList';
import type { RowDialog } from './ApplicationRow';
import { LeaveProjectDialog } from './LeaveProjectDialog';
import { MyProjectsTabs } from './MyProjectsTabs';
import { SubmitDeliverablesDialog } from './SubmitDeliverablesDialog';
import { isApplicationsTab, parseTab } from './tabs';
import { anyMayGreet, isAwaitingGreetThreads, useGreetThreads } from './useGreetThreads';
import { ViewSubmissionDialog } from './ViewSubmissionDialog';
import { WithdrawDialog } from './WithdrawDialog';

interface OpenDialog {
  readonly kind: RowDialog;
  readonly application: MyApplication;
}

/**
 * Student's applications (Figma "my-projects"): 28px/800 title, status tabs kept in `?tab=`,
 * one list card with a row per application and the next action for its status. The last tab,
 * `?tab=invitations`, shows the invitations panel (T2) instead.
 */
export function MyProjectsPage() {
  useDocumentTitle('My Projects');
  const [searchParams] = useSearchParams();
  const view = parseTab(searchParams.get('tab'));
  const invitationCount = usePendingInvitationCount();

  return (
    <PageContainer className="flex flex-col gap-6 pt-12 pb-20">
      <h1 className="text-28 leading-[34px] font-extrabold text-navy">My Projects</h1>
      <MyProjectsTabs active={view} invitationCount={invitationCount} />
      {isApplicationsTab(view) ? <ApplicationsView tab={view} /> : <InvitationsPanel />}
    </PageContainer>
  );
}

/** The list of one application tab and the row dialogs (withdraw, submit / resubmit, view, leave). */
function ApplicationsView({ tab }: { readonly tab: MyApplicationsTab }) {
  const query = useQuery({ queryKey: qk.myApplications(tab), queryFn: () => applicationsApi.mine(tab) });
  // Rows that may say hi wait for the thread list, so they never swap the icon button for "Say hi" after painting.
  const greets = anyMayGreet(query.data);
  const greetThreads = useGreetThreads(greets);
  const isPending = query.isPending || isAwaitingGreetThreads(greets, greetThreads);
  const [dialog, setDialog] = useState<OpenDialog | null>(null);
  const returnFocusRef = useRef<HTMLElement | null>(null);

  const openDialog = useCallback((kind: RowDialog, application: MyApplication) => {
    returnFocusRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setDialog({ kind, application });
  }, []);

  const closeDialog = useCallback(() => setDialog(null), []);

  // Dialogs are unmounted on close, so the browser does not restore focus itself: once the modal is gone,
  // return focus to the row button that opened it (it may no longer exist, e.g. after withdrawing).
  useEffect(() => {
    if (dialog) return;
    const trigger = returnFocusRef.current;
    returnFocusRef.current = null;
    if (trigger?.isConnected) trigger.focus();
  }, [dialog]);

  return (
    <>
      <ApplicationList
        tab={tab}
        applications={query.data}
        isPending={isPending}
        error={query.error}
        onRetry={() => void query.refetch()}
        onOpenDialog={openDialog}
      />
      {dialog?.kind === 'withdraw' && <WithdrawDialog application={dialog.application} onClose={closeDialog} />}
      {dialog?.kind === 'submit' && <SubmitDeliverablesDialog application={dialog.application} onClose={closeDialog} />}
      {dialog?.kind === 'view' && <ViewSubmissionDialog application={dialog.application} onClose={closeDialog} />}
      {dialog?.kind === 'leave' && <LeaveProjectDialog application={dialog.application} onClose={closeDialog} />}
    </>
  );
}
