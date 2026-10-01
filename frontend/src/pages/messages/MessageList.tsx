import type { MessageThread, ThreadMessage, UserRole } from '../../api/types';
import { PlainText } from '../../components/ui/PlainText';
import { cn } from '../../lib/cn';
import { formatRelativeTime } from '../../lib/format';
import { MessageMenu } from './MessageMenu';
import { groupByDay } from './threadMessages';

export interface MessageActions {
  readonly onReport: (message: ThreadMessage) => void;
  /** Students only: blocks the company of the thread. */
  readonly onBlock?: () => void;
  readonly blockLabel?: string;
}

interface MessageBubbleProps extends MessageActions {
  readonly message: ThreadMessage;
  readonly counterpartName: string;
  readonly menuSide: 'top' | 'bottom';
}

function MessageBubble({ message, counterpartName, onReport, onBlock, blockLabel, menuSide }: MessageBubbleProps) {
  const { mine } = message;
  return (
    <li className={cn('group flex items-start gap-1', mine ? 'justify-end' : 'justify-start')}>
      <div className={cn('flex max-w-[85%] flex-col gap-1 sm:max-w-[80%]', mine ? 'items-end' : 'items-start')}>
        <span className="sr-only">{mine ? 'You' : counterpartName}:</span>
        <PlainText
          as="div"
          text={message.body}
          className={cn(
            'rounded-2xl px-3.5 py-2.5 text-14 leading-[1.5]',
            mine ? 'rounded-br-md bg-navy text-white' : 'rounded-bl-md bg-subtle text-ink',
          )}
          linkClassName={mine ? 'text-white hover:text-white/80' : undefined}
        />
        <time dateTime={message.createdAt} title={new Date(message.createdAt).toLocaleString()} className="px-1 text-11 text-muted">
          {formatRelativeTime(message.createdAt)}
        </time>
      </div>
      {!mine && (
        <div className="ml-auto pt-1">
          <MessageMenu onReport={() => onReport(message)} onBlock={onBlock} blockLabel={blockLabel} side={menuSide} />
        </div>
      )}
    </li>
  );
}

function DaySeparator({ label }: { readonly label: string }) {
  return (
    <li role="presentation" className="flex items-center gap-3 py-1 text-12 font-semibold text-muted">
      <span aria-hidden className="h-px flex-1 bg-line" />
      <span>{label}</span>
      <span aria-hidden className="h-px flex-1 bg-line" />
    </li>
  );
}

interface MessageListProps extends MessageActions {
  readonly thread: MessageThread;
  readonly viewerRole: UserRole;
}

/** The last two messages of a longer thread open their menu upwards (the list is scrolled to the bottom). */
function menuSideFor(message: ThreadMessage, items: readonly ThreadMessage[]): 'top' | 'bottom' {
  const index = items.indexOf(message);
  return items.length > 2 && index >= items.length - 2 ? 'top' : 'bottom';
}

/** Messages grouped by day: your own in navy bubbles on the right, the other side's on `bg-subtle`. */
export function MessageList({ thread, onReport, onBlock, blockLabel }: MessageListProps) {
  const groups = groupByDay(thread.items);
  return (
    <ol className="flex flex-col gap-3" aria-label="Messages">
      {groups.map((group) => [
        <DaySeparator key={`day-${group.key}`} label={group.label} />,
        ...group.items.map((message) => (
          <MessageBubble
            key={message.id}
            message={message}
            counterpartName={thread.counterpart.name}
            onReport={onReport}
            onBlock={onBlock}
            blockLabel={blockLabel}
            menuSide={menuSideFor(message, thread.items)}
          />
        )),
      ])}
    </ol>
  );
}
