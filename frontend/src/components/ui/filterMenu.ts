/** Shared types and helpers of the filter chip menus (FilterDropdown / FilterMenuPanel). */

export interface FilterOption<T extends string> {
  readonly value: T;
  readonly label: string;
}

/** Loading state of a filter menu's options (e.g. skills that come from the API). */
export type OptionsStatus = 'loading' | 'error' | 'ready';

/** Selector for the focusable options inside a filter menu. */
export const OPTION_SELECTOR = '[role="menuitemradio"]';

/** Label of the selected option; falls back to the raw value (e.g. a skill that is not in the list). */
export function selectedLabel<T extends string>(options: readonly FilterOption<T>[], value: T | null): string | null {
  if (value === null) return null;
  return options.find((option) => option.value === value)?.label ?? value;
}
