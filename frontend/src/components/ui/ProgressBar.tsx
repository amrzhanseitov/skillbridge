import { cn } from '../../lib/cn';

export type ProgressTone = 'navy' | 'success' | 'info' | 'warning';

const TONES: Record<ProgressTone, string> = {
  navy: 'bg-navy',
  success: 'bg-success',
  info: 'bg-info',
  warning: 'bg-warning',
};

interface ProgressBarProps {
  /** 0–100; clamped and rounded. */
  readonly value: number;
  /** Accessible name, e.g. "Your fit". */
  readonly label: string;
  readonly tone?: ProgressTone;
  /** `sm` 6px, `md` 8px (the passport skill bars). */
  readonly size?: 'sm' | 'md';
  readonly className?: string;
}

/** Horizontal bar like the passport skill bars: gray track, rounded, coloured fill (`role="progressbar"`). */
export function ProgressBar({ value, label, tone = 'navy', size = 'md', className }: ProgressBarProps) {
  const percent = Math.min(100, Math.max(0, Math.round(Number.isFinite(value) ? value : 0)));
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuenow={percent}
      aria-valuemin={0}
      aria-valuemax={100}
      className={cn('w-full overflow-hidden rounded bg-line', size === 'sm' ? 'h-1.5' : 'h-2', className)}
    >
      <div className={cn('h-full rounded transition-[width] duration-300', TONES[tone])} style={{ width: `${percent}%` }} />
    </div>
  );
}
