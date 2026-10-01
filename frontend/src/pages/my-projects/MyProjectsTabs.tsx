import { useEffect, useRef } from 'react';
import { Link } from 'react-router';
import { cn } from '../../lib/cn';
import { type MyProjectsView, TABS } from './tabs';

interface MyProjectsTabsProps {
  readonly active: MyProjectsView;
  /** Pending invitations: a navy count chip on the "Invitations" tab while above 0. */
  readonly invitationCount: number;
}

/** On phones the bar scrolls horizontally: keep the active tab visible (horizontal scroll only, never the page). */
function useRevealActiveTab(active: MyProjectsView) {
  const navRef = useRef<HTMLElement>(null);
  const activeRef = useRef<HTMLAnchorElement>(null);
  useEffect(() => {
    const nav = navRef.current;
    const link = activeRef.current;
    if (!nav || !link || nav.scrollWidth <= nav.clientWidth) return;
    const navRect = nav.getBoundingClientRect();
    const linkRect = link.getBoundingClientRect();
    if (linkRect.right > navRect.right) nav.scrollLeft += linkRect.right - navRect.right;
    else if (linkRect.left < navRect.left) nav.scrollLeft -= navRect.left - linkRect.left;
  }, [active]);
  return { navRef, activeRef };
}

/**
 * Figma tab bar: 32px gap, 1px #E2E8F0 bottom line; tab = 15px label, active 600 navy with a 2px navy
 * indicator 12px below it (sitting on the bottom line), inactive 500 slate.
 * The line is an inset shadow so the indicator can overlap it even while the bar scrolls horizontally on phones.
 */
export function MyProjectsTabs({ active, invitationCount }: MyProjectsTabsProps) {
  const { navRef, activeRef } = useRevealActiveTab(active);
  return (
    <nav
      ref={navRef}
      aria-label="Filter applications"
      className="flex gap-8 shadow-[inset_0_-1px_0_var(--color-line)] max-sm:gap-6 max-sm:overflow-x-auto max-sm:[scrollbar-width:none]"
    >
      {TABS.map((tab) => {
        const isActive = tab.key === active;
        return (
          <Link
            key={tab.key}
            ref={isActive ? activeRef : undefined}
            to={{ search: `?tab=${tab.key}` }}
            preventScrollReset
            aria-current={isActive ? 'page' : undefined}
            className={cn(
              'group flex shrink-0 flex-col gap-3 text-15 leading-[18px] whitespace-nowrap transition-colors',
              isActive ? 'font-semibold text-navy' : 'font-medium text-body hover:text-navy',
            )}
          >
            <span className="flex items-center gap-2">
              {tab.label}
              {tab.key === 'invitations' && invitationCount > 0 && (
                <>
                  {' '}
                  <CountChip count={invitationCount} />
                </>
              )}
            </span>
            <span
              aria-hidden
              className={cn('h-0.5 w-full', isActive ? 'bg-navy' : 'bg-transparent group-hover:bg-line')}
            />
          </Link>
        );
      })}
    </nav>
  );
}

/** Navy count chip (11px/700, 18px tall) next to a tab label; part of the link text: "Invitations 2". */
function CountChip({ count }: { readonly count: number }) {
  return (
    <span className="inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-navy px-1.5 text-11 leading-none font-bold text-white tabular-nums">
      {count}
    </span>
  );
}
