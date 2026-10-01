import { ArrowLeft } from 'lucide-react';
import { Link } from 'react-router';
import type { UserRole } from '../../api/types';
import { ConversationBody } from './ConversationBody';
import { ConversationFooter } from './ConversationFooter';
import { CounterpartAvatar, CounterpartTitle, ProjectLine } from './ConversationParts';
import { useConversationView } from './useConversationView';

interface ConversationPaneProps {
  readonly applicationId: string;
  readonly viewerRole: UserRole;
}

/** Right pane of the inbox (full width on mobile, with a way back to the list). */
export function ConversationPane({ applicationId, viewerRole }: ConversationPaneProps) {
  const view = useConversationView(applicationId, viewerRole);
  const thread = view.conversation.thread.data;

  return (
    <section aria-label={thread ? `Conversation with ${thread.counterpart.name}` : 'Conversation'} className="flex min-h-0 flex-1 flex-col">
      <header className="flex min-h-[73px] items-center gap-3 border-b border-line px-4 py-4 sm:px-5">
        <Link
          to="/messages"
          aria-label="All conversations"
          className="-ml-1.5 rounded-lg p-1.5 text-body hover:bg-subtle hover:text-navy lg:hidden"
        >
          <ArrowLeft className="size-5" aria-hidden />
        </Link>
        {thread && (
          <>
            <CounterpartAvatar counterpart={thread.counterpart} />
            <div className="flex min-w-0 flex-1 flex-col gap-1">
              <h2 className="flex min-w-0 flex-wrap items-center gap-2 text-16 font-bold text-navy">
                <CounterpartTitle counterpart={thread.counterpart} />
              </h2>
              <p className="truncate text-13 text-body">
                <ProjectLine thread={thread} viewerRole={viewerRole} />
              </p>
            </div>
          </>
        )}
      </header>
      <ConversationBody
        conversation={view.conversation}
        viewerRole={viewerRole}
        actions={view.actions}
        onSuggest={view.suggest}
      />
      {thread && (
        <div className="border-t border-line px-4 py-4 sm:px-5">
          <ConversationFooter
            thread={thread}
            viewerRole={viewerRole}
            send={view.conversation.send}
            draft={view.draft}
            onDraftChange={view.setDraft}
            textareaRef={view.textareaRef}
          />
        </div>
      )}
      {view.dialogs}
    </section>
  );
}
