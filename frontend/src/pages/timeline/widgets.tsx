// Cross-track widget (Wave 2). Implemented by the certificates + timeline track; other tracks only place it.
import { History } from 'lucide-react';
import { useState } from 'react';
import { Button } from '../../components/ui/Button';
import { cn } from '../../lib/cn';
import { TimelineModal } from './TimelineModal';

export { TimelineModal, type TimelineModalProps } from './TimelineModal';

export interface TimelineButtonProps {
  /** The application whose activity timeline (GET /api/applications/:id/events) is shown. */
  readonly applicationId: string;
  /** Shown in the modal title, e.g. the project title. */
  readonly title: string;
  /** Visible label; defaults to "Activity". */
  readonly label?: string;
  readonly variant?: 'button' | 'link';
  readonly className?: string;
}

const LINK_CLASS =
  'inline-flex items-center gap-1 rounded text-13 leading-4 font-semibold whitespace-nowrap text-navy hover:underline hover:underline-offset-2';

/**
 * Opens a modal with the application's activity timeline: a secondary 32px button with a history icon, or an inline
 * text link (13px/600 navy). The accessible name adds the title ("Activity: UI Redesign for checkout").
 */
export function TimelineButton({ applicationId, title, label = 'Activity', variant = 'button', className }: TimelineButtonProps) {
  const [open, setOpen] = useState(false);
  const accessibleName = `${label}: ${title}`;
  const icon = <History size={variant === 'button' ? 16 : 14} nonScalingStroke className="shrink-0" aria-hidden />;
  return (
    <>
      {variant === 'button' ? (
        <Button variant="secondary" size="sm" icon={icon} aria-label={accessibleName} onClick={() => setOpen(true)} className={className}>
          {label}
        </Button>
      ) : (
        <button type="button" aria-label={accessibleName} onClick={() => setOpen(true)} className={cn(LINK_CLASS, className)}>
          {icon}
          {label}
        </button>
      )}
      <TimelineModal applicationId={applicationId} title={title} open={open} onClose={() => setOpen(false)} />
    </>
  );
}
