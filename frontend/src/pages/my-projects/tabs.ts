import type { MyApplicationsTab } from '../../api/types';

/** A My Projects view: an application tab (the API `tab` param) or the frontend-only invitations list. */
export type MyProjectsView = MyApplicationsTab | 'invitations';

export interface TabDefinition {
  readonly key: MyProjectsView;
  readonly label: string;
}

/** Tabs in Figma order, then "Invitations" (v0.0.2) last; `key` is the `?tab=` URL value. */
export const TABS: readonly TabDefinition[] = [
  { key: 'all', label: 'All Applications' },
  { key: 'active', label: 'Active' },
  { key: 'submitted', label: 'Submitted' },
  { key: 'completed', label: 'Completed' },
  { key: 'invitations', label: 'Invitations' },
];

export const DEFAULT_TAB: MyApplicationsTab = 'all';

/** Reads `?tab=`; unknown or missing values fall back to "all". */
export function parseTab(value: string | null): MyProjectsView {
  return TABS.find((tab) => tab.key === value)?.key ?? DEFAULT_TAB;
}

export function isApplicationsTab(view: MyProjectsView): view is MyApplicationsTab {
  return view !== 'invitations';
}
