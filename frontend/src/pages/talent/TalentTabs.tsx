import { Link, useLocation } from 'react-router';
import { cn } from '../../lib/cn';
import type { TalentTab } from './talentFilters';

interface TabItem {
  readonly key: TalentTab;
  readonly label: string;
  /** Shown as "(N)" once known. */
  readonly count?: number;
}

interface TalentTabsProps {
  readonly active: TalentTab;
  readonly shortlistCount?: number;
  readonly invitedCount?: number;
}

/** Keeps the other params (filters, tag) and swaps `tab`; the Search tab is the default, so it has no param. */
function tabSearch(current: string, tab: TalentTab): string {
  const params = new URLSearchParams(current);
  if (tab === 'search') params.delete('tab');
  else params.set('tab', tab);
  const query = params.toString();
  return query ? `?${query}` : '';
}

/**
 * Same tab bar as My Projects (Figma): 32px gap, 1px line underneath, 15px labels; the active tab is 600 navy with a
 * 2px navy indicator. On phones the bar scrolls horizontally.
 */
export function TalentTabs({ active, shortlistCount, invitedCount }: TalentTabsProps) {
  const location = useLocation();
  const tabs: readonly TabItem[] = [
    { key: 'search', label: 'Search' },
    { key: 'shortlist', label: 'Shortlist', count: shortlistCount },
    { key: 'invited', label: 'Invited', count: invitedCount },
  ];
  return (
    <nav
      aria-label="Find Talent sections"
      className="flex gap-8 shadow-[inset_0_-1px_0_var(--color-line)] max-sm:gap-6 max-sm:overflow-x-auto max-sm:[scrollbar-width:none]"
    >
      {tabs.map((tab) => {
        const isActive = tab.key === active;
        return (
          <Link
            key={tab.key}
            to={{ search: tabSearch(location.search, tab.key) }}
            preventScrollReset
            aria-current={isActive ? 'page' : undefined}
            className={cn(
              'group flex shrink-0 flex-col gap-3 text-15 leading-[18px] whitespace-nowrap transition-colors',
              isActive ? 'font-semibold text-navy' : 'font-medium text-body hover:text-navy',
            )}
          >
            <span>
              {tab.label}
              {tab.count !== undefined && ` (${tab.count})`}
            </span>
            <span aria-hidden className={cn('h-0.5 w-full', isActive ? 'bg-navy' : 'bg-transparent group-hover:bg-line')} />
          </Link>
        );
      })}
    </nav>
  );
}
