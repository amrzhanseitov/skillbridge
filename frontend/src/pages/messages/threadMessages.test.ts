import { describe, expect, it } from 'vitest';
import { buildThread, buildThreadList, buildThreadMessage, buildThreadSummary } from './testData';
import {
  appendMessage,
  dayLabel,
  groupByDay,
  hasUnreadThread,
  lastMessageLine,
  mergeMessages,
  parseApplicationParam,
} from './threadMessages';

const NOW = new Date(2026, 8, 26, 15, 0, 0);

describe('mergeMessages', () => {
  it('appends newer messages, drops duplicates and keeps the oldest-first order', () => {
    const a = buildThreadMessage({ id: 'a', createdAt: '2026-09-26T10:00:00.000Z' });
    const b = buildThreadMessage({ id: 'b', createdAt: '2026-09-26T10:05:00.000Z' });
    const c = buildThreadMessage({ id: 'c', createdAt: '2026-09-26T10:10:00.000Z' });
    const current = [a, b];
    const merged = mergeMessages(current, [c, b]);
    expect(merged.map((item) => item.id)).toEqual(['a', 'b', 'c']);
    expect(current.map((item) => item.id)).toEqual(['a', 'b']);
    expect(mergeMessages(current, [])).toBe(current);
  });
});

describe('appendMessage', () => {
  it('returns a new thread with the message at the end, once', () => {
    const thread = buildThread({ items: [buildThreadMessage({ id: 'a', createdAt: '2026-09-26T11:00:00.000Z' })] });
    const sent = buildThreadMessage({ id: 'sent', mine: true, createdAt: '2026-09-26T12:00:00.000Z' });
    const next = appendMessage(thread, sent);
    expect(next.items.map((item) => item.id)).toEqual(['a', 'sent']);
    expect(thread.items).toHaveLength(1);
    expect(appendMessage(next, sent).items).toHaveLength(2);
  });
});

describe('dayLabel and groupByDay', () => {
  it('labels today, yesterday and older days', () => {
    expect(dayLabel(new Date(2026, 8, 26, 9).toISOString(), NOW)).toBe('Today');
    expect(dayLabel(new Date(2026, 8, 25, 23).toISOString(), NOW)).toBe('Yesterday');
    expect(dayLabel(new Date(2026, 8, 21, 8).toISOString(), NOW)).toBe('Sep 21, 2026');
  });

  it('groups consecutive messages by local day', () => {
    const items = [
      buildThreadMessage({ id: '1', createdAt: new Date(2026, 8, 21, 8).toISOString() }),
      buildThreadMessage({ id: '2', createdAt: new Date(2026, 8, 21, 18).toISOString() }),
      buildThreadMessage({ id: '3', createdAt: new Date(2026, 8, 26, 9).toISOString() }),
    ];
    const groups = groupByDay(items, NOW);
    expect(groups.map((group) => [group.label, group.items.map((item) => item.id)])).toEqual([
      ['Sep 21, 2026', ['1', '2']],
      ['Today', ['3']],
    ]);
  });
});

describe('thread list helpers', () => {
  it('finds unread threads by application id', () => {
    const list = buildThreadList([
      buildThreadSummary({ applicationId: 'app-1', unreadCount: 0 }),
      buildThreadSummary({ applicationId: 'app-2', unreadCount: 2 }),
    ]);
    expect(hasUnreadThread(list, 'app-1')).toBe(false);
    expect(hasUnreadThread(list, 'app-2')).toBe(true);
    expect(hasUnreadThread(undefined, 'app-2')).toBe(false);
  });

  it('prefixes your own last message with "You:"', () => {
    expect(lastMessageLine({ preview: 'See you soon', createdAt: '', mine: true })).toBe('You: See you soon');
    expect(lastMessageLine({ preview: 'Welcome!', createdAt: '', mine: false })).toBe('Welcome!');
    expect(lastMessageLine(null)).toBe('');
  });

  it('accepts only UUIDs from ?application=', () => {
    expect(parseApplicationParam('00000000-0000-4000-8000-0000000000a1')).toBe('00000000-0000-4000-8000-0000000000a1');
    expect(parseApplicationParam('nope')).toBeNull();
    expect(parseApplicationParam(null)).toBeNull();
  });
});
