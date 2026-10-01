import type { ReactNode } from 'react';
import { cn } from '../../lib/cn';

export type PillTone = 'gray' | 'success' | 'warning' | 'info' | 'danger' | 'navy';

const TONES: Record<PillTone, string> = {
  gray: 'bg-line text-body',
  success: 'bg-success-bg text-success-ink',
  warning: 'bg-warning-bg text-warning-ink',
  info: 'bg-info-bg text-info-ink',
  danger: 'bg-danger-bg text-danger-ink',
  navy: 'bg-navy text-white',
};

interface PillProps {
  readonly tone?: PillTone;
  readonly children: ReactNode;
  readonly className?: string;
}

/** Rounded pill with the Figma status-pill metrics (12px/600, padding 6×12, radius 99). */
export function Pill({ tone = 'gray', children, className }: PillProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full px-3 py-1.5 text-12 font-semibold whitespace-nowrap',
        TONES[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}
