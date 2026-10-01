import type { HTMLAttributes } from 'react';
import { cn } from '../../lib/cn';

/** White card: 1px #E2E8F0 border, radius 12, soft shadow (0 4 12 rgba(0,0,0,.02)). Add padding via className. */
export function Card({ className, ...rest }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('rounded-xl border border-line bg-white shadow-card', className)} {...rest} />;
}
