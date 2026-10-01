import { Maximize2 } from 'lucide-react';
import { Link } from 'react-router';
import type { UserRole } from '../../api/types';
import { Drawer } from '../../components/ui/Drawer';
import { ConversationBody } from './ConversationBody';
import { ConversationFooter } from './ConversationFooter';
import { CounterpartAvatar, CounterpartTitle, ProjectLine } from './ConversationParts';
import { useConversationView } from './useConversationView';

interface ConversationDrawerProps {
  readonly applicationId: string;
  /** Shown until the thread has loaded. */
  readonly counterpartName: string;
  readonly viewerRole: UserRole;
  readonly open: boolean;
  readonly onClose: () => void;
}

/**
 * The conversation of one application in a right-side drawer (440px, full screen below `sm`). Stays mounted while
 * closed, so the native dialog returns focus to the button that opened it; nothing is fetched until it opens.
 */
export function ConversationDrawer({ applicationId, counterpartName, viewerRole, open, onClose }: ConversationDrawerProps) {
  const view = useConversationView(applicationId, viewerRole, open);
  const thread = view.conversation.thread.data;

  return (
    <>
      <Drawer
        open={open}
        onClose={onClose}
        title={thread ? <CounterpartTitle counterpart={thread.counterpart} /> : counterpartName}
        description={thread ? <ProjectLine thread={thread} viewerRole={viewerRole} /> : undefined}
        leading={thread ? <CounterpartAvatar counterpart={thread.counterpart} /> : undefined}
        actions={
          <Link
            to={`/messages?application=${applicationId}`}
            aria-label="Open in Messages"
            title="Open in Messages"
            className="rounded-lg p-2 text-muted hover:bg-subtle hover:text-navy"
          >
            <Maximize2 className="size-4" aria-hidden />
          </Link>
        }
        bodyClassName="flex flex-col"
        footer={
          thread ? (
            <ConversationFooter
              thread={thread}
              viewerRole={viewerRole}
              send={view.conversation.send}
              draft={view.draft}
              onDraftChange={view.setDraft}
              textareaRef={view.textareaRef}
            />
          ) : undefined
        }
        closeLabel="Close conversation"
      >
        <ConversationBody
          conversation={view.conversation}
          viewerRole={viewerRole}
          actions={view.actions}
          onSuggest={view.suggest}
        />
      </Drawer>
      {view.dialogs}
    </>
  );
}
