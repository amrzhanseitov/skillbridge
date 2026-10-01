import { MessagesSquare } from 'lucide-react';
import { Link } from 'react-router';
import type { ThreadSummary } from '../../api/types';
import { ErrorState } from '../../components/ui/PageState';
import { cn } from '../../lib/cn';
import { formatRelativeTime } from '../../lib/format';
import { CounterpartAvatar } from './ConversationParts';
import { lastMessageLine } from './threadMessages';
import type { useThreadList } from './useThreadList';

interface ThreadListItemProps {
  readonly thread: ThreadSummary;
  readonly selected: boolean;
}

function ThreadListItem({ thread, selected }: ThreadListItemProps) {
  const unread = thread.unreadCount > 0;
  return (
    <li className="border-b border-line max-lg:last:border-b-0">
      <Link
        to={`/messages?application=${thread.applicationId}`}
        aria-current={selected ? 'page' : undefined}
        className={cn(
          'flex items-start gap-3 px-4 py-3.5 transition-colors',
          selected ? 'bg-subtle' : 'hover:bg-page',
        )}
      >
        <CounterpartAvatar counterpart={thread.counterpart} size={40} />
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="flex items-baseline gap-2">
            <span className={cn('truncate text-14 text-navy', unread ? 'font-bold' : 'font-semibold')}>
              {thread.counterpart.name}
            </span>
            {thread.lastMessage && (
              <time dateTime={thread.lastMessage.createdAt} className="ml-auto shrink-0 text-12 text-muted">
                {formatRelativeTime(thread.lastMessage.createdAt)}
              </time>
            )}
          </span>
          <span className="truncate text-12 text-body">{thread.project.title}</span>
          <span className="flex items-center gap-2">
            <span className={cn('truncate text-13', unread ? 'font-semibold text-ink' : 'text-muted')}>
              {lastMessageLine(thread.lastMessage)}
            </span>
            {unread && (
              <>
                <span aria-hidden className="ml-auto size-2.5 shrink-0 rounded-full bg-info" />
                <span className="sr-only">, {thread.unreadCount} unread</span>
              </>
            )}
          </span>
        </span>
      </Link>
    </li>
  );
}

function ThreadListSkeleton() {
  return (
    <ul aria-hidden className="flex flex-col">
      {[0, 1, 2, 3].map((row) => (
        <li key={row} className="flex items-start gap-3 border-b border-line px-4 py-3.5">
          <span className="size-10 shrink-0 animate-pulse rounded-full bg-subtle" />
          <span className="flex flex-1 flex-col gap-2 pt-1">
            <span className="h-3 w-2/5 animate-pulse rounded bg-subtle" />
            <span className="h-3 w-3/5 animate-pulse rounded bg-subtle" />
            <span className="h-3 w-4/5 animate-pulse rounded bg-subtle" />
          </span>
        </li>
      ))}
    </ul>
  );
}

interface ThreadListProps {
  readonly query: ReturnType<typeof useThreadList>;
  readonly selectedId: string | null;
}

/** Left pane of the inbox: one row per thread, newest first, with an unread dot. */
export function ThreadList({ query, selectedId }: ThreadListProps) {
  if (query.isPending) return <ThreadListSkeleton />;
  if (query.isError) {
    return <ErrorState error={query.error} title="We could not load your messages" onRetry={() => void query.refetch()} />;
  }
  if (query.data.items.length === 0) {
    return (
      <div className="flex flex-col items-center gap-3 px-6 py-12 text-center">
        <MessagesSquare className="size-6 text-muted" aria-hidden />
        <p className="text-14 text-body">No conversations yet.</p>
      </div>
    );
  }
  return (
    <nav aria-label="Conversations" className="min-h-0 flex-1 overflow-y-auto">
      <ul className="flex flex-col">
        {query.data.items.map((thread) => (
          <ThreadListItem key={thread.applicationId} thread={thread} selected={thread.applicationId === selectedId} />
        ))}
      </ul>
    </nav>
  );
}
