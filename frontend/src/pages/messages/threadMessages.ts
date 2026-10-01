import type { MessageThread, ThreadLastMessage, ThreadList, ThreadMessage } from '../../api/types';
import { formatDate } from '../../lib/format';

/** Pure helpers for conversations: merging polled messages, day separators and thread-list lines. */

function byCreatedAt(a: ThreadMessage, b: ThreadMessage): number {
  return a.createdAt < b.createdAt ? -1 : a.createdAt > b.createdAt ? 1 : 0;
}

/** Adds the messages that are not there yet (polling with `after`), oldest first; never mutates `current`. */
export function mergeMessages(current: readonly ThreadMessage[], incoming: readonly ThreadMessage[]): readonly ThreadMessage[] {
  const known = new Set(current.map((item) => item.id));
  const fresh = incoming.filter((item) => !known.has(item.id));
  if (fresh.length === 0) return current;
  return [...current, ...fresh].sort(byCreatedAt);
}

/** The thread with a just-sent message appended (idempotent). */
export function appendMessage(thread: MessageThread, message: ThreadMessage): MessageThread {
  return { ...thread, items: mergeMessages(thread.items, [message]) };
}

function localDayKey(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

/** "Today", "Yesterday", else "Sep 21, 2026" (local time). */
export function dayLabel(iso: string, now: Date = new Date()): string {
  const key = localDayKey(new Date(iso));
  if (key === localDayKey(now)) return 'Today';
  const yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
  if (key === localDayKey(yesterday)) return 'Yesterday';
  return formatDate(key);
}

export interface DayGroup {
  readonly key: string;
  readonly label: string;
  readonly items: readonly ThreadMessage[];
}

/** Consecutive messages of the same local day, for the day separators. */
export function groupByDay(items: readonly ThreadMessage[], now: Date = new Date()): readonly DayGroup[] {
  return items.reduce<readonly DayGroup[]>((groups, item) => {
    const key = localDayKey(new Date(item.createdAt));
    const last = groups[groups.length - 1];
    if (last && last.key === key) return [...groups.slice(0, -1), { ...last, items: [...last.items, item] }];
    return [...groups, { key, label: dayLabel(item.createdAt, now), items: [item] }];
  }, []);
}

/** Whether the thread list says this application's thread has unread messages. */
export function hasUnreadThread(list: ThreadList | undefined, applicationId: string): boolean {
  return list?.items.some((item) => item.applicationId === applicationId && item.unreadCount > 0) ?? false;
}

/** The preview line of a thread-list item: "You: …" for your own last message. */
export function lastMessageLine(lastMessage: ThreadLastMessage | null): string {
  if (!lastMessage) return '';
  return lastMessage.mine ? `You: ${lastMessage.preview}` : lastMessage.preview;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** `?application=<id>`: a UUID or nothing (anything else would only produce a 404). */
export function parseApplicationParam(value: string | null): string | null {
  return value && UUID.test(value) ? value.toLowerCase() : null;
}
