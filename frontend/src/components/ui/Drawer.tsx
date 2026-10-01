import { X } from 'lucide-react';
import { useId, type ReactNode } from 'react';
import { cn } from '../../lib/cn';
import { useNativeDialog } from './useNativeDialog';

interface DrawerProps {
  readonly open: boolean;
  readonly onClose: () => void;
  /** Heading (the dialog's accessible name); can hold rich content such as a name plus a chip. */
  readonly title: ReactNode;
  /** Line under the title, e.g. the project name. */
  readonly description?: ReactNode;
  /** Shown left of the title (avatar or logo). */
  readonly leading?: ReactNode;
  /** Buttons between the title and the close button (e.g. "Open in Messages", a kebab menu). */
  readonly actions?: ReactNode;
  readonly children?: ReactNode;
  /** Pinned under the scrolling body (e.g. a message composer). */
  readonly footer?: ReactNode;
  /** Replaces the body's default padding and scrolling (e.g. a message list that manages its own scroll). */
  readonly bodyClassName?: string;
  /** Prevents closing via Esc/backdrop while a request is running. */
  readonly busy?: boolean;
  readonly closeLabel?: string;
}

interface DrawerHeaderProps extends Pick<DrawerProps, 'title' | 'description' | 'leading' | 'actions'> {
  readonly titleId: string;
  readonly descriptionId: string;
  readonly closeLabel: string;
  readonly onClose: () => void;
}

function DrawerHeader({ title, description, leading, actions, titleId, descriptionId, closeLabel, onClose }: DrawerHeaderProps) {
  return (
    <header className="flex items-start gap-3 border-b border-line px-5 py-4">
      {leading && <div className="shrink-0">{leading}</div>}
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <h2 id={titleId} className="flex min-w-0 flex-wrap items-center gap-2 text-16 font-bold text-navy">
          {title}
        </h2>
        {description && (
          <p id={descriptionId} className="truncate text-13 text-body">
            {description}
          </p>
        )}
      </div>
      {actions && <div className="flex shrink-0 items-center gap-1">{actions}</div>}
      <button
        type="button"
        onClick={onClose}
        aria-label={closeLabel}
        className="-mr-2 shrink-0 rounded-lg p-2 text-muted hover:bg-subtle hover:text-navy"
      >
        <X className="size-5" aria-hidden />
      </button>
    </header>
  );
}

/**
 * Side panel on a native <dialog> (focus trap + Esc from the browser): 440px on the right from `sm`, full screen
 * below it. Header, a scrolling body and an optional pinned footer.
 */
export function Drawer({
  open,
  onClose,
  title,
  description,
  leading,
  actions,
  children,
  footer,
  bodyClassName,
  busy = false,
  closeLabel = 'Close panel',
}: DrawerProps) {
  const ref = useNativeDialog(open);
  const titleId = useId();
  const descriptionId = useId();
  const requestClose = () => {
    if (!busy) onClose();
  };

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      aria-describedby={description ? descriptionId : undefined}
      onCancel={(event) => {
        // React bubbles `cancel` through the component tree: Esc in a nested dialog must not close this one.
        if (event.target !== event.currentTarget) return;
        event.preventDefault();
        requestClose();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) requestClose();
      }}
      className="fixed inset-y-0 right-0 left-auto m-0 h-dvh max-h-none w-full max-w-none border-0 bg-white p-0 text-body shadow-popover open:animate-fade-in sm:w-[440px] sm:border-l sm:border-line"
    >
      {open && (
        <div className="flex h-full flex-col">
          <DrawerHeader
            title={title}
            description={description}
            leading={leading}
            actions={actions}
            titleId={titleId}
            descriptionId={descriptionId}
            closeLabel={closeLabel}
            onClose={requestClose}
          />
          <div className={cn('min-h-0 flex-1', bodyClassName ?? 'overflow-y-auto px-5 py-4')}>{children}</div>
          {footer && <div className="border-t border-line px-5 py-4">{footer}</div>}
        </div>
      )}
    </dialog>
  );
}
