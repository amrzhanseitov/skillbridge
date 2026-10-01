import { CalendarClock } from 'lucide-react';
import { cn } from '../../lib/cn';
import { dueStatus, type DueTone } from '../../lib/dates';
import { formatShortDate, todayIso } from '../../lib/format';

const TONES: Record<DueTone, string> = {
  neutral: 'text-body',
  warning: 'font-semibold text-warning-ink',
  danger: 'font-semibold text-danger-ink',
};

interface DueDateLabelProps {
  /** YYYY-MM-DD (MyApplication / CompanyApplicant `dueDate`). */
  readonly dueDate: string;
  /** YYYY-MM-DD; defaults to the local today (tests pass a fixed date). */
  readonly today?: string;
  /** Drops the "Due " prefix, for a column already titled "DUE": "Oct 12 · 9 days left". */
  readonly compact?: boolean;
  readonly showIcon?: boolean;
  readonly className?: string;
}

/** "Due Oct 12 · 9 days left": warning colour within 3 days (due day included), danger once overdue. */
export function DueDateLabel({ dueDate, today, compact = false, showIcon = true, className }: DueDateLabelProps) {
  const status = dueStatus(dueDate, today ?? todayIso());
  const date = formatShortDate(dueDate);
  const text = `${compact ? '' : 'Due '}${date} · ${status.remaining}`;
  return (
    <span className={cn('inline-flex items-center gap-1.5 text-13 whitespace-nowrap', TONES[status.tone], className)}>
      {showIcon && <CalendarClock size={14} nonScalingStroke className="shrink-0" aria-hidden />}
      <time dateTime={dueDate}>{text}</time>
    </span>
  );
}
