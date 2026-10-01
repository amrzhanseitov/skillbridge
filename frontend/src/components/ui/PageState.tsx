import { CircleAlert, LoaderCircle } from 'lucide-react';
import type { ReactNode } from 'react';
import { errorMessage } from '../../api/client';
import { cn } from '../../lib/cn';
import { Button } from './Button';

export function Spinner({ className, label = 'Loading' }: { readonly className?: string; readonly label?: string }) {
  return <LoaderCircle role="status" aria-label={label} className={cn('size-6 animate-spin text-navy', className)} />;
}

/** Centered spinner for a whole page or section. */
export function PageLoader({ className }: { readonly className?: string }) {
  return (
    <div className={cn('flex min-h-[40vh] items-center justify-center', className)}>
      <Spinner />
    </div>
  );
}

interface ErrorStateProps {
  readonly error?: unknown;
  readonly title?: string;
  readonly onRetry?: () => void;
  readonly className?: string;
}

export function ErrorState({ error, title = 'We could not load this page', onRetry, className }: ErrorStateProps) {
  return (
    <div className={cn('flex min-h-[40vh] flex-col items-center justify-center gap-4 px-6 text-center', className)}>
      <span className="flex size-12 items-center justify-center rounded-full bg-danger-bg text-danger-ink">
        <CircleAlert className="size-6" aria-hidden />
      </span>
      <div className="flex flex-col gap-2">
        <h2 className="text-18 font-bold text-navy">{title}</h2>
        <p className="max-w-md text-14 leading-[1.5] text-body">{errorMessage(error)}</p>
      </div>
      {onRetry && (
        <Button variant="outline" size="sm" onClick={onRetry}>
          Try again
        </Button>
      )}
    </div>
  );
}

interface EmptyStateProps {
  readonly icon?: ReactNode;
  readonly title: string;
  readonly description?: ReactNode;
  readonly action?: ReactNode;
  readonly className?: string;
}

export function EmptyState({ icon, title, description, action, className }: EmptyStateProps) {
  return (
    <div className={cn('flex flex-col items-center justify-center gap-4 px-6 py-14 text-center', className)}>
      {icon && <span className="flex size-12 items-center justify-center rounded-full bg-tag text-tag-ink">{icon}</span>}
      <div className="flex flex-col gap-2">
        <h3 className="text-16 font-bold text-navy">{title}</h3>
        {description && <p className="max-w-md text-14 leading-[1.5] text-body">{description}</p>}
      </div>
      {action}
    </div>
  );
}
