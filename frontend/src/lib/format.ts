import type { ApplicationStatus, WorkFormat } from '../api/types';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'] as const;

function parseDate(value: string): Date | null {
  // Calendar dates (YYYY-MM-DD) are parsed as local dates so they never shift by a day.
  const calendar = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  const date = calendar ? new Date(Number(calendar[1]), Number(calendar[2]) - 1, Number(calendar[3])) : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

/** "Oct 15, 2026" (Figma style: zero-padded day). */
export function formatDate(value: string): string {
  const date = parseDate(value);
  if (!date) return value;
  return `${MONTHS[date.getMonth()]} ${String(date.getDate()).padStart(2, '0')}, ${date.getFullYear()}`;
}

/** "Oct 01" — used for "Completed Oct 01". */
export function formatShortDate(value: string): string {
  const date = parseDate(value);
  if (!date) return value;
  return `${MONTHS[date.getMonth()]} ${String(date.getDate()).padStart(2, '0')}`;
}

/** "4 Weeks" / "1 Week". */
export function formatWeeks(weeks: number): string {
  return `${weeks} ${weeks === 1 ? 'Week' : 'Weeks'}`;
}

/** "4 weeks" lowercase, for sentences such as "Completed in 3 weeks". */
export function formatWeeksLower(weeks: number): string {
  return `${weeks} ${weeks === 1 ? 'week' : 'weeks'}`;
}

const usd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });

/** "$1,200" */
export function formatUsd(amount: number): string {
  return usd.format(amount);
}

/** "$1,200 Stipend" or "Unpaid". */
export function formatStipend(isPaid: boolean, stipendUsd: number | null): string {
  return isPaid && stipendUsd ? `${formatUsd(stipendUsd)} Stipend` : 'Unpaid';
}

const FORMAT_LABEL: Record<WorkFormat, string> = { remote: 'Remote', onsite: 'On-site', hybrid: 'Hybrid' };

/** "Remote", "Hybrid (SF)", "On-site (Berlin)". */
export function formatWorkFormat(format: WorkFormat, location: string): string {
  const label = FORMAT_LABEL[format];
  return location && format !== 'remote' ? `${label} (${location})` : label;
}

/** "4.8 / 5.0" */
export function formatRating(rating: number): string {
  return `${rating.toFixed(1)} / 5.0`;
}

const STUDENT_STATUS_LABEL: Record<ApplicationStatus, string> = {
  applied: 'Applied',
  in_progress: 'In Progress',
  submitted: 'Submitted',
  completed: 'Completed',
  declined: 'Declined',
  withdrawn: 'Withdrawn',
};

const COMPANY_STATUS_LABEL: Record<ApplicationStatus, string> = {
  ...STUDENT_STATUS_LABEL,
  applied: 'Reviewing',
  in_progress: 'In Progress',
  submitted: 'Needs Review',
};

export function statusLabel(status: ApplicationStatus, audience: 'student' | 'company' = 'student'): string {
  return (audience === 'company' ? COMPANY_STATUS_LABEL : STUDENT_STATUS_LABEL)[status];
}

/** "just now", "5m ago", "3h ago", "2d ago", then a date. */
export function formatRelativeTime(value: string, now: Date = new Date()): string {
  const date = parseDate(value);
  if (!date) return value;
  const seconds = Math.max(0, Math.round((now.getTime() - date.getTime()) / 1000));
  if (seconds < 60) return 'just now';
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.round(hours / 24);
  if (days < 7) return `${days}d ago`;
  return formatDate(value);
}

/** "AJ" for "Alex Johnson". */
export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const letters = parts.length > 1 ? [parts[0], parts[parts.length - 1]] : parts;
  return letters.map((part) => part?.[0]?.toUpperCase() ?? '').join('') || '?';
}

/** Today's date as YYYY-MM-DD in local time. */
export function todayIso(now: Date = new Date()): string {
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${now.getFullYear()}-${month}-${day}`;
}
