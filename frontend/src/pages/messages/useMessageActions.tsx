import { type ReactNode, useState } from 'react';
import type { MessageThread, ThreadMessage, UserRole } from '../../api/types';
import { BlockCompanyDialog, ReportMessageDialog } from './MessageDialogs';
import type { MessageActions } from './MessageList';

type OpenDialog = { readonly kind: 'report'; readonly message: ThreadMessage } | { readonly kind: 'block' } | null;

export interface MessageActionsState {
  readonly actions: MessageActions;
  /** Render next to (never inside) a Drawer, so their Esc does not close it. */
  readonly dialogs: ReactNode;
}

/** Report (everyone) and "Block {Company}" (students) for the other side's messages, with their dialogs. */
export function useMessageActions(thread: MessageThread | undefined, viewerRole: UserRole): MessageActionsState {
  const [dialog, setDialog] = useState<OpenDialog>(null);
  const company = viewerRole === 'student' ? (thread?.counterpart.company ?? null) : null;
  const close = () => setDialog(null);

  const actions: MessageActions = {
    onReport: (message) => setDialog({ kind: 'report', message }),
    ...(company ? { onBlock: () => setDialog({ kind: 'block' }), blockLabel: `Block ${company.name}` } : {}),
  };
  const dialogs = (
    <>
      {dialog?.kind === 'report' && <ReportMessageDialog message={dialog.message} onClose={close} />}
      {dialog?.kind === 'block' && company && thread && (
        <BlockCompanyDialog company={company} applicationId={thread.applicationId} onClose={close} />
      )}
    </>
  );
  return { actions, dialogs };
}
