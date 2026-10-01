import { Check, Search } from 'lucide-react';
import type { KeyboardEvent, Ref } from 'react';
import { cn } from '../../lib/cn';
import { OPTION_SELECTOR, type FilterOption, type OptionsStatus } from './filterMenu';
import { Spinner } from './PageState';

interface SearchInput {
  readonly value: string;
  readonly onChange: (value: string) => void;
  readonly label: string;
}

interface FilterMenuPanelProps<T extends string> {
  readonly ref?: Ref<HTMLDivElement>;
  readonly id: string;
  readonly label: string;
  readonly options: readonly FilterOption<T>[];
  readonly value: T | null;
  readonly onSelect: (value: T) => void;
  readonly alignRight: boolean;
  readonly status: OptionsStatus;
  readonly onRetry?: () => void;
  readonly emptyText?: string;
  readonly search: SearchInput | null;
}

function focusableOptions(panel: HTMLElement): HTMLElement[] {
  return [...panel.querySelectorAll<HTMLElement>(OPTION_SELECTOR)];
}

/** Index of the option to focus for a key press, or null when the key is not handled. */
function nextOptionIndex(key: string, current: number, count: number, inInput: boolean): number | null {
  if (key === 'ArrowDown') return inInput ? 0 : (current + 1) % count;
  if (inInput) return null; // Up/Home/End keep their text-editing meaning inside the filter input.
  if (key === 'ArrowUp') return current <= 0 ? count - 1 : current - 1;
  if (key === 'Home') return 0;
  if (key === 'End') return count - 1;
  return null;
}

/** Arrow keys / Home / End move between options; ArrowDown in the filter input jumps to the first option. */
function onPanelKeyDown(event: KeyboardEvent<HTMLDivElement>) {
  const items = focusableOptions(event.currentTarget);
  if (items.length === 0) return;
  const current = items.findIndex((item) => item === event.target);
  const next = nextOptionIndex(event.key, current, items.length, event.target instanceof HTMLInputElement);
  if (next === null) return;
  event.preventDefault();
  items[next]?.focus();
}

function StatusMessage({ status, onRetry, emptyText }: Pick<FilterMenuPanelProps<string>, 'status' | 'onRetry' | 'emptyText'>) {
  if (status === 'loading') {
    return (
      <div className="flex justify-center py-6">
        <Spinner className="size-5" label="Loading options" />
      </div>
    );
  }
  if (status === 'error') {
    return (
      <div className="flex flex-col items-center gap-2 px-3 py-4 text-center">
        <p className="text-13 text-body">Could not load the options.</p>
        {onRetry && (
          <button type="button" onClick={onRetry} className="text-13 font-semibold text-navy hover:underline">
            Try again
          </button>
        )}
      </div>
    );
  }
  return <p className="px-3 py-4 text-center text-13 text-muted">{emptyText ?? 'Nothing to choose from yet'}</p>;
}

/** Popover card (Figma card style + shadow-popover) with an optional filter input and radio-style options. */
export function FilterMenuPanel<T extends string>({
  ref,
  id,
  label,
  options,
  value,
  onSelect,
  alignRight,
  status,
  onRetry,
  emptyText,
  search,
}: FilterMenuPanelProps<T>) {
  const showOptions = status === 'ready' && options.length > 0;
  return (
    <div
      ref={ref}
      id={id}
      tabIndex={-1}
      onKeyDown={onPanelKeyDown}
      className={cn(
        'absolute top-full z-30 mt-2 flex w-max min-w-[200px] max-w-[min(280px,calc(100vw-32px))] animate-pop-in flex-col rounded-xl border border-line bg-white p-1.5 shadow-popover outline-none',
        alignRight ? 'right-0' : 'left-0',
      )}
    >
      {search && status === 'ready' && (
        <div className="relative flex items-center p-1 pb-1.5">
          <Search size={14} nonScalingStroke className="pointer-events-none absolute left-3.5 text-muted" aria-hidden />
          <input
            type="text"
            value={search.value}
            onChange={(event) => search.onChange(event.target.value)}
            placeholder={`${search.label}…`}
            aria-label={search.label}
            autoComplete="off"
            className="h-9 w-full rounded-lg border border-line bg-white pr-3 pl-8 text-13 text-ink outline-none placeholder:text-muted focus:border-navy focus:ring-[3px] focus:ring-navy/10"
          />
        </div>
      )}
      {showOptions ? (
        <div role="menu" aria-label={label} className="flex max-h-[264px] flex-col overflow-y-auto">
          {options.map((option) => {
            const checked = option.value === value;
            return (
              <button
                key={option.value}
                type="button"
                role="menuitemradio"
                aria-checked={checked}
                // Menu pattern: arrows move between items, Tab leaves the menu (and closes it).
                tabIndex={-1}
                onClick={() => onSelect(option.value)}
                className={cn(
                  'flex w-full shrink-0 items-center justify-between gap-3 rounded-lg px-3 py-2.5 text-left text-14 transition-colors hover:bg-subtle focus-visible:bg-subtle focus-visible:outline-offset-0',
                  checked ? 'font-semibold text-navy' : 'font-medium text-body hover:text-navy',
                )}
              >
                <span className="truncate">{option.label}</span>
                {checked && <Check size={16} nonScalingStroke className="shrink-0" aria-hidden />}
              </button>
            );
          })}
        </div>
      ) : (
        <StatusMessage status={status} onRetry={onRetry} emptyText={emptyText} />
      )}
    </div>
  );
}
