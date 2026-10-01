import { describe, expect, it } from 'vitest';
import type { ApplicationEventType } from '../../api/types';
import { actorLabel, EVENT_META, eventTime, formatDateTime } from './timelineEvents';

const ALL_TYPES: readonly ApplicationEventType[] = [
  'applied',
  'invitation_accepted',
  'accepted',
  'declined',
  'withdrawn',
  'left',
  'submitted',
  'resubmitted',
  'changes_requested',
  'engagement_ended',
  'reviewed',
];

describe('EVENT_META', () => {
  it('has a distinct label and an icon for every event type', () => {
    const labels = ALL_TYPES.map((type) => EVENT_META[type].label);
    expect(new Set(labels).size).toBe(ALL_TYPES.length);
    for (const type of ALL_TYPES) expect(EVENT_META[type].icon).toBeTruthy();
  });

  it('colours exits red, reviews green and change requests amber', () => {
    expect(EVENT_META.declined.tone).toBe('danger');
    expect(EVENT_META.engagement_ended.tone).toBe('danger');
    expect(EVENT_META.reviewed.tone).toBe('success');
    expect(EVENT_META.changes_requested.tone).toBe('warning');
  });
});

describe('actorLabel', () => {
  it('names the viewer "You" and the other side by role', () => {
    expect(actorLabel('student', 'student')).toBe('You');
    expect(actorLabel('company', 'student')).toBe('Company');
    expect(actorLabel('company', 'company')).toBe('You');
    expect(actorLabel('student', 'company')).toBe('Student');
  });

  it('has no actor for backfilled events or an unknown viewer', () => {
    expect(actorLabel(null, 'student')).toBeNull();
    expect(actorLabel('student', null)).toBe('Student');
  });
});

describe('eventTime', () => {
  const now = new Date('2026-09-26T12:00:00.000Z');

  it('pairs a relative time with the absolute date and time', () => {
    const time = eventTime('2026-09-26T09:00:00.000Z', now);

    expect(time.relative).toBe('3h ago');
    expect(time.absolute).toBe(formatDateTime('2026-09-26T09:00:00.000Z'));
  });

  it('drops the relative part once it would only repeat the date', () => {
    expect(eventTime('2026-09-01T09:00:00.000Z', now).relative).toBeNull();
  });
});

describe('formatDateTime', () => {
  it('reads like "Sep 26, 2026, 9:05 AM" in local time', () => {
    const local = new Date(2026, 8, 26, 9, 5);

    expect(formatDateTime(local.toISOString())).toBe('Sep 26, 2026, 9:05 AM');
  });

  it('returns the input when it is not a date', () => {
    expect(formatDateTime('soon')).toBe('soon');
  });
});
