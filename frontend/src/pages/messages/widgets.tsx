/**
 * Cross-track widget owned by T3 (messages). T4 (applicant cards) and T5 (My Projects rows, "Say hi to {Company}")
 * place it. The nav dot uses `api/useUnreadMessagesCount`.
 */
import { MessageSquare } from 'lucide-react';
import { type ReactNode, useState } from 'react';
import { useAuth } from '../../auth/useAuth';
import { Button } from '../../components/ui/Button';
import { cn } from '../../lib/cn';
import { ConversationDrawer } from './ConversationDrawer';
import { useThreadUnread } from './useThreadUnread';

export interface MessageButtonProps {
  readonly applicationId: string;
  /** For the accessible name and the drawer title, e.g. "Message Stripe". */
  readonly counterpartName: string;
  /** `button`: labelled secondary button (default); `icon`: icon-only button. */
  readonly variant?: 'button' | 'icon';
  /** Overrides the default label "Message" (e.g. "Say hi to Stripe"). */
  readonly label?: string;
  readonly className?: string;
}

function UnreadDot({ className }: { readonly className?: string }) {
  return <span aria-hidden className={cn('size-2 shrink-0 rounded-full bg-danger ring-2 ring-white', className)} />;
}

function accessibleName(label: string | undefined, counterpartName: string, unread: boolean): string {
  const name = label ?? `Message ${counterpartName}`;
  return unread ? `${name}, unread messages` : name;
}

/** Opens the ConversationDrawer for this application; shows an unread dot from the thread list when it is loaded. */
export function MessageButton({ applicationId, counterpartName, variant = 'button', label, className }: MessageButtonProps): ReactNode {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const unread = useThreadUnread(applicationId);
  if (!user) return null;

  const trigger =
    variant === 'icon' ? (
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={accessibleName(label, counterpartName, unread)}
        title={label ?? `Message ${counterpartName}`}
        className={cn(
          'relative inline-flex size-8 shrink-0 items-center justify-center rounded-md border border-line bg-white text-body transition-colors hover:bg-subtle hover:text-navy',
          className,
        )}
      >
        <MessageSquare className="size-4" aria-hidden />
        {unread && <UnreadDot className="absolute -top-0.5 -right-0.5" />}
      </button>
    ) : (
      <Button
        variant="secondary"
        size="sm"
        onClick={() => setOpen(true)}
        aria-label={accessibleName(label, counterpartName, unread)}
        icon={<MessageSquare className="size-4" aria-hidden />}
        className={cn('relative', className)}
      >
        {label ?? 'Message'}
        {unread && <UnreadDot className="absolute -top-1 -right-1" />}
      </Button>
    );

  return (
    <>
      {trigger}
      <ConversationDrawer
        applicationId={applicationId}
        counterpartName={counterpartName}
        viewerRole={user.role}
        open={open}
        onClose={() => setOpen(false)}
      />
    </>
  );
}
