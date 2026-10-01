import {
  useCallback,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
  type RefObject,
} from 'react';
import { cn } from '../../lib/cn';
import { useDismiss } from '../../lib/useDismiss';

const FOCUSABLE = 'input, textarea, select, button:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])';

/** Spread onto the trigger button. */
export interface PopoverTriggerProps {
  readonly ref: RefObject<HTMLButtonElement | null>;
  readonly onClick: () => void;
  readonly 'aria-expanded': boolean;
  readonly 'aria-controls': string | undefined;
  readonly 'aria-haspopup': 'dialog';
}

interface PopoverProps {
  /** Renders the trigger; spread the given props onto a <button>. */
  readonly trigger: (props: PopoverTriggerProps) => ReactNode;
  /** Panel content; the function form receives `close` (e.g. for a Save or Cancel button). */
  readonly children: ReactNode | ((close: () => void) => ReactNode);
  /** Accessible name of the panel (role="dialog"). */
  readonly label: string;
  /** Panel edge aligned with the trigger. */
  readonly align?: 'start' | 'end';
  readonly side?: 'bottom' | 'top';
  /** Controlled open state (optional). */
  readonly open?: boolean;
  readonly onOpenChange?: (open: boolean) => void;
  readonly className?: string;
  /** Width and padding of the panel; defaults to 320px wide, 16px padding. */
  readonly panelClassName?: string;
}

interface PopoverState {
  readonly open: boolean;
  readonly rootRef: RefObject<HTMLDivElement | null>;
  readonly triggerRef: RefObject<HTMLButtonElement | null>;
  readonly panelRef: RefObject<HTMLDivElement | null>;
  readonly toggle: () => void;
  readonly closeAndFocusTrigger: () => void;
  readonly onKeyDown: (event: KeyboardEvent<HTMLDivElement>) => void;
}

/** Open state (controlled or not), outside-click dismissal, focus on open and Esc handling. */
function usePopoverState(controlledOpen: boolean | undefined, onOpenChange: ((open: boolean) => void) | undefined): PopoverState {
  const [uncontrolledOpen, setUncontrolledOpen] = useState(false);
  const open = controlledOpen ?? uncontrolledOpen;
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  const setOpen = useCallback(
    (next: boolean) => {
      if (controlledOpen === undefined) setUncontrolledOpen(next);
      onOpenChange?.(next);
    },
    [controlledOpen, onOpenChange],
  );
  const close = useCallback(() => setOpen(false), [setOpen]);
  const closeAndFocusTrigger = useCallback(() => {
    setOpen(false);
    triggerRef.current?.focus({ preventScroll: true });
  }, [setOpen]);
  useDismiss(rootRef, open, close);

  useLayoutEffect(() => {
    const panel = panelRef.current;
    if (!open || !panel || panel.contains(document.activeElement)) return;
    (panel.querySelector<HTMLElement>(FOCUSABLE) ?? panel).focus({ preventScroll: true });
  }, [open]);

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== 'Escape' || !open) return;
    // Keeps a surrounding <dialog> (drawer, modal) open: only the popover closes.
    event.preventDefault();
    event.stopPropagation();
    closeAndFocusTrigger();
  };

  return { open, rootRef, triggerRef, panelRef, toggle: () => setOpen(!open), closeAndFocusTrigger, onKeyDown };
}

/**
 * Non-modal popover anchored to a trigger, styled like FilterMenuPanel (white card, shadow-popover). Focus moves
 * into the panel on open; Esc closes it and returns focus to the trigger (without closing a surrounding dialog);
 * a click outside closes it.
 */
export function Popover({
  trigger,
  children,
  label,
  align = 'start',
  side = 'bottom',
  open: controlledOpen,
  onOpenChange,
  className,
  panelClassName,
}: PopoverProps) {
  const state = usePopoverState(controlledOpen, onOpenChange);
  const panelId = useId();

  return (
    <div ref={state.rootRef} className={cn('relative inline-flex', className)} onKeyDown={state.onKeyDown}>
      {trigger({
        ref: state.triggerRef,
        onClick: state.toggle,
        'aria-expanded': state.open,
        'aria-controls': state.open ? panelId : undefined,
        'aria-haspopup': 'dialog',
      })}
      {state.open && (
        <div
          ref={state.panelRef}
          id={panelId}
          role="dialog"
          aria-label={label}
          tabIndex={-1}
          className={cn(
            'absolute z-30 flex max-w-[calc(100vw-32px)] animate-pop-in flex-col rounded-xl border border-line bg-white shadow-popover outline-none',
            side === 'bottom' ? 'top-full mt-2' : 'bottom-full mb-2',
            align === 'start' ? 'left-0' : 'right-0',
            panelClassName ?? 'w-[320px] p-4',
          )}
        >
          {typeof children === 'function' ? children(state.closeAndFocusTrigger) : children}
        </div>
      )}
    </div>
  );
}
