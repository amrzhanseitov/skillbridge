import { ChevronDown, X } from 'lucide-react';
import {
  useCallback,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type FocusEvent,
  type KeyboardEvent,
} from 'react';
import { cn } from '../../lib/cn';
import { useDismiss } from '../../lib/useDismiss';
import { OPTION_SELECTOR, selectedLabel, type FilterOption, type OptionsStatus } from './filterMenu';
import { FilterMenuPanel } from './FilterMenuPanel';

/** Popovers flip to the right edge of the chip when they would leave the viewport (16px gutter). */
const VIEWPORT_GUTTER = 16;

interface FilterDropdownProps<T extends string> {
  /** Chip label when nothing is selected, e.g. "Duration". */
  readonly label: string;
  readonly options: readonly FilterOption<T>[];
  readonly value: T | null;
  readonly onChange: (value: T | null) => void;
  /** Shows a small filter input above the options. */
  readonly searchable?: boolean;
  readonly searchLabel?: string;
  readonly status?: OptionsStatus;
  readonly onRetry?: () => void;
  readonly emptyText?: string;
}

/**
 * Figma filter chip (white, 1px line border, radius 8, 10×16 padding, 8px gap, 14/500 slate + 14px chevron)
 * with a popover menu. An active chip shows the chosen value in navy with an × that clears it.
 */
export function FilterDropdown<T extends string>({
  label,
  options,
  value,
  onChange,
  searchable = false,
  searchLabel,
  status = 'ready',
  onRetry,
  emptyText,
}: FilterDropdownProps<T>) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [alignRight, setAlignRight] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const panelId = useId();

  const activeLabel = selectedLabel(options, value);
  const active = activeLabel !== null;

  const close = useCallback(() => {
    setOpen(false);
    setSearch('');
  }, []);
  useDismiss(rootRef, open, close);

  // Return focus to the chip for keyboard users without scrolling the page (e.g. if it was scrolled off-screen).
  const closeAndFocusTrigger = () => {
    close();
    triggerRef.current?.focus({ preventScroll: true });
  };

  const visibleOptions = useMemo(() => {
    const needle = search.trim().toLowerCase();
    return needle ? options.filter((option) => option.label.toLowerCase().includes(needle)) : options;
  }, [options, search]);

  // On open, and again when async options (skills) arrive: keep the panel on screen and move focus into it,
  // unless focus is already inside (never steal it from the filter input or an option).
  useLayoutEffect(() => {
    const root = rootRef.current;
    const panel = panelRef.current;
    if (!open || !root || !panel) return;
    setAlignRight(root.getBoundingClientRect().left + panel.offsetWidth > window.innerWidth - VIEWPORT_GUTTER);
    if (panel.contains(document.activeElement)) return;
    const focusTarget =
      panel.querySelector<HTMLElement>('input') ??
      panel.querySelector<HTMLElement>(`${OPTION_SELECTOR}[aria-checked="true"]`) ??
      panel.querySelector<HTMLElement>(OPTION_SELECTOR);
    focusTarget?.focus();
  }, [open, status]);

  const select = (next: T) => {
    if (next !== value) onChange(next);
    closeAndFocusTrigger();
  };

  const clear = () => {
    onChange(null);
    closeAndFocusTrigger();
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Escape' && open) {
      event.preventDefault();
      closeAndFocusTrigger();
    }
  };

  // Tabbing out of the chip or its menu closes the menu.
  const onBlur = (event: FocusEvent<HTMLDivElement>) => {
    const next = event.relatedTarget;
    if (open && !(next instanceof Node && event.currentTarget.contains(next))) close();
  };

  return (
    <div ref={rootRef} className="relative" onKeyDown={onKeyDown} onBlur={onBlur}>
      <div
        className={cn(
          'flex h-[37px] items-center rounded-lg border bg-white text-14 font-medium transition-colors',
          active ? 'border-navy text-navy' : 'border-line text-body',
        )}
      >
        <button
          ref={triggerRef}
          type="button"
          onClick={() => (open ? close() : setOpen(true))}
          aria-haspopup="menu"
          aria-expanded={open}
          aria-controls={open ? panelId : undefined}
          aria-label={active ? `${label}: ${activeLabel}` : label}
          className={cn(
            'flex h-full items-center gap-2 rounded-[7px] whitespace-nowrap transition-colors hover:bg-subtle',
            active ? 'pr-1 pl-[15px]' : 'px-[15px]',
          )}
        >
          <span>{activeLabel ?? label}</span>
          {!active && (
            <ChevronDown
              size={14}
              nonScalingStroke
              className={cn('transition-transform', open && 'rotate-180')}
              aria-hidden
            />
          )}
        </button>
        {active && (
          <button
            type="button"
            onClick={clear}
            aria-label={`Clear ${label} filter`}
            className="mr-[11px] flex size-[22px] items-center justify-center rounded-md transition-colors hover:bg-subtle"
          >
            <X size={14} nonScalingStroke aria-hidden />
          </button>
        )}
      </div>
      {open && (
        <FilterMenuPanel
          ref={panelRef}
          id={panelId}
          label={label}
          options={visibleOptions}
          value={value}
          onSelect={select}
          alignRight={alignRight}
          status={status}
          onRetry={onRetry}
          emptyText={search.trim() ? `No matches for “${search.trim()}”` : emptyText}
          search={searchable ? { value: search, onChange: setSearch, label: searchLabel ?? `Filter ${label.toLowerCase()}` } : null}
        />
      )}
    </div>
  );
}
