import {
  Award,
  Ban,
  CircleCheck,
  CircleX,
  LogOut,
  MailCheck,
  MessageSquareWarning,
  RefreshCw,
  Send,
  Undo2,
  Upload,
  type LucideIcon,
} from 'lucide-react';
import type { ApplicationEventType, UserRole } from '../../api/types';
import { formatDate, formatRelativeTime } from '../../lib/format';

/** How each activity-timeline event reads: the title, its icon and the colour of the icon bubble. */

export type EventTone = 'info' | 'success' | 'warning' | 'danger' | 'neutral';

export interface EventMeta {
  readonly label: string;
  readonly icon: LucideIcon;
  readonly tone: EventTone;
}

export const EVENT_META: Readonly<Record<ApplicationEventType, EventMeta>> = {
  applied: { label: 'Applied', icon: Send, tone: 'info' },
  invitation_accepted: { label: 'Invitation accepted, work started', icon: MailCheck, tone: 'info' },
  accepted: { label: 'Accepted, work started', icon: CircleCheck, tone: 'info' },
  declined: { label: 'Application declined', icon: CircleX, tone: 'danger' },
  withdrawn: { label: 'Application withdrawn', icon: Undo2, tone: 'neutral' },
  left: { label: 'Left the project', icon: LogOut, tone: 'neutral' },
  submitted: { label: 'Work submitted', icon: Upload, tone: 'warning' },
  resubmitted: { label: 'Work resubmitted', icon: RefreshCw, tone: 'warning' },
  changes_requested: { label: 'Changes requested', icon: MessageSquareWarning, tone: 'warning' },
  engagement_ended: { label: 'Engagement ended', icon: Ban, tone: 'danger' },
  reviewed: { label: 'Reviewed, project completed', icon: Award, tone: 'success' },
};

/** Icon bubble colours, from the status pill palette. */
export const TONE_CLASSES: Readonly<Record<EventTone, string>> = {
  info: 'bg-info-bg text-info-ink',
  success: 'bg-success-bg text-success-ink',
  warning: 'bg-warning-bg text-warning-ink',
  danger: 'bg-danger-bg text-danger-ink',
  neutral: 'bg-subtle text-body',
};

const ROLE_LABEL: Readonly<Record<UserRole, string>> = { student: 'Student', company: 'Company' };

/** "You" for the viewer's own actions, else the other side's role; null for backfilled events (unknown actor). */
export function actorLabel(actorRole: UserRole | null, viewerRole: UserRole | null): string | null {
  if (actorRole === null) return null;
  return actorRole === viewerRole ? 'You' : ROLE_LABEL[actorRole];
}

const TIME = new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit' });

/** "Sep 26, 2026, 9:05 AM" in local time; the input itself when it is not a date. */
export function formatDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return `${formatDate(iso)}, ${TIME.format(date)}`;
}

export interface EventTime {
  /** "3h ago"; null once the relative form would only repeat the date (a week or more ago). */
  readonly relative: string | null;
  readonly absolute: string;
}

export function eventTime(iso: string, now: Date = new Date()): EventTime {
  const relative = formatRelativeTime(iso, now);
  return { relative: relative === formatDate(iso) ? null : relative, absolute: formatDateTime(iso) };
}
