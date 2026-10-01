import { useRef } from 'react';
import type { UserRole } from '../../api/types';
import { ErrorState, Spinner } from '../../components/ui/PageState';
import { cn } from '../../lib/cn';
import { ConversationEmpty } from './ConversationEmpty';
import { type MessageActions, MessageList } from './MessageList';
import type { ConversationState } from './useConversation';
import { useStickToBottom } from './useStickToBottom';

interface ConversationBodyProps {
  readonly conversation: ConversationState;
  readonly viewerRole: UserRole;
  readonly actions: MessageActions;
  readonly onSuggest: (text: string) => void;
  readonly className?: string;
}

/** The scrolling message area: loading, error, empty prompt or the messages (pinned to the newest one). */
export function ConversationBody({ conversation, viewerRole, actions, onSuggest, className }: ConversationBodyProps) {
  const ref = useRef<HTMLDivElement>(null);
  const { data, isPending, isError, error, refetch } = conversation.thread;
  const items = data?.items ?? [];
  useStickToBottom(ref, items.length, items[items.length - 1]?.mine ?? false);

  return (
    <div
      ref={ref}
      role="log"
      aria-live="polite"
      aria-busy={isPending || undefined}
      className={cn('flex min-h-0 flex-1 flex-col overflow-y-auto px-5 py-4', className)}
    >
      {isPending && (
        <div className="flex flex-1 items-center justify-center py-10">
          <Spinner label="Loading messages" />
        </div>
      )}
      {isError && !data && (
        <ErrorState
          error={error}
          title="We could not load this conversation"
          onRetry={() => void refetch()}
          className="flex-1 py-10"
        />
      )}
      {data && items.length === 0 && <ConversationEmpty thread={data} viewerRole={viewerRole} onSuggest={onSuggest} />}
      {data && items.length > 0 && <MessageList thread={data} viewerRole={viewerRole} {...actions} />}
    </div>
  );
}
