import { X } from 'lucide-react';
import { useId, type ReactNode } from 'react';
import { cn } from '../../lib/cn';
import { useNativeDialog } from './useNativeDialog';

interface ModalProps {
  readonly open: boolean;
  readonly onClose: () => void;
  readonly title: string;
  readonly description?: ReactNode;
  readonly children?: ReactNode;
  /** Action buttons, rendered right-aligned at the bottom. */
  readonly footer?: ReactNode;
  /** `xl` (1024px) is for wide content such as the Compare applicants table. */
  readonly size?: 'sm' | 'md' | 'lg' | 'xl';
  /** Prevents closing via Esc/backdrop while a request is running. */
  readonly busy?: boolean;
}

const WIDTHS = { sm: 'max-w-[420px]', md: 'max-w-[560px]', lg: 'max-w-[720px]', xl: 'max-w-5xl' } as const;

/** Accessible modal on top of the native <dialog> element (focus trap + Esc handled by the browser). */
export function Modal({ open, onClose, title, description, children, footer, size = 'md', busy = false }: ModalProps) {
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
      className={cn(
        'm-auto w-[calc(100vw-32px)] rounded-2xl border border-line bg-white p-0 text-body shadow-popover open:animate-pop-in',
        WIDTHS[size],
      )}
    >
      {open && (
        <div className="flex max-h-[calc(100vh-64px)] flex-col">
          <div className="flex items-start justify-between gap-4 px-6 pt-6">
            <div className="flex flex-col gap-1.5">
              <h2 id={titleId} className="text-20 font-bold text-navy">
                {title}
              </h2>
              {description && (
                <p id={descriptionId} className="text-14 leading-[1.5] text-body">
                  {description}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={requestClose}
              aria-label="Close dialog"
              className="-mr-2 -mt-1 rounded-lg p-2 text-muted hover:bg-subtle hover:text-navy"
            >
              <X className="size-5" aria-hidden />
            </button>
          </div>
          {children && <div className="overflow-y-auto px-6 pt-5">{children}</div>}
          {footer && <div className="flex flex-wrap justify-end gap-3 px-6 pt-6 pb-6">{footer}</div>}
          {!footer && <div className="pb-6" />}
        </div>
      )}
    </dialog>
  );
}
