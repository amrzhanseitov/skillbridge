import { CircleCheckBig, X } from 'lucide-react';
import type { ReactNode } from 'react';
import type { ApplicationStatus } from '../../api/types';
import { cn } from '../../lib/cn';
import { statusLabel } from '../../lib/format';

interface TagProps {
  readonly children: ReactNode;
  readonly className?: string;
  /** Renders a small remove button (used by tag inputs). */
  readonly onRemove?: () => void;
  readonly removeLabel?: string;
}

/** Skill tag: #EEF2F6 background, #2B3D5E 12px/500, radius 6, padding 4×10. */
export function Tag({ children, className, onRemove, removeLabel }: TagProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-md bg-tag px-2.5 py-1 text-12 font-medium whitespace-nowrap text-tag-ink',
        className,
      )}
    >
      {children}
      {onRemove && (
        <button
          type="button"
          onClick={onRemove}
          aria-label={removeLabel ?? `Remove ${String(children)}`}
          className="-mr-1 rounded p-0.5 text-tag-ink/70 hover:bg-white hover:text-navy"
        >
          <X className="size-3" aria-hidden />
        </button>
      )}
    </span>
  );
}

/** Green "✓ VERIFIED" chip next to company names. */
export function VerifiedTag({ className, label = 'Verified' }: { readonly className?: string; readonly label?: string }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-0.5 rounded bg-success-bg px-1.5 py-0.5 text-10 font-semibold uppercase text-success-ink',
        className,
      )}
    >
      <CircleCheckBig size={10} className="size-2.5" strokeWidth={2} nonScalingStroke aria-hidden />
      {label}
    </span>
  );
}

const PILL_COLORS: Record<ApplicationStatus, string> = {
  applied: 'bg-line text-body',
  in_progress: 'bg-info-bg text-info-ink',
  submitted: 'bg-warning-bg text-warning-ink',
  completed: 'bg-success-bg text-success-ink',
  declined: 'bg-danger-bg text-danger-ink',
  withdrawn: 'bg-subtle text-muted',
};

interface StatusPillProps {
  readonly status: ApplicationStatus;
  /** Companies see "Reviewing" / "Needs Review" instead of "Applied" / "Submitted". */
  readonly audience?: 'student' | 'company';
  readonly className?: string;
}

/** Rounded status pill: 12px/600, padding 6×12, fully rounded (My Projects rows). */
export function StatusPill({ status, audience = 'student', className }: StatusPillProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full px-3 py-1.5 text-12 font-semibold whitespace-nowrap',
        PILL_COLORS[status],
        className,
      )}
    >
      {statusLabel(status, audience)}
    </span>
  );
}

/** Small square chip (e.g. "Reviewing" on applicant cards): 11px/600, #EEF2F6, radius 4. */
export function Chip({ children, className }: { readonly children: ReactNode; readonly className?: string }) {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded bg-tag px-2.5 py-1 text-11 font-semibold whitespace-nowrap text-tag-ink',
        className,
      )}
    >
      {children}
    </span>
  );
}
