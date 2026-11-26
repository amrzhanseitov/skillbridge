import type { ReactNode } from 'react';
import { cn } from '../../lib/cn';

/** Same grid as the marketplace: 3 columns with 24px gaps (2 under lg, 1 on phones). */
export const TALENT_GRID = 'grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3';
const SKELETON_COUNT = 6;

function Bar({ className }: { readonly className: string }) {
  return <span className={cn('block animate-pulse rounded bg-subtle', className)} />;
}

/** Placeholder shaped like a TalentCard. */
export function TalentCardSkeleton() {
  return (
    <div aria-hidden className="flex h-full flex-col gap-4 rounded-xl border border-line bg-white p-[23px] shadow-card">
      <div className="flex items-start gap-3">
        <Bar className="size-12 rounded-full" />
        <div className="flex flex-1 flex-col gap-2 pt-0.5">
          <Bar className="h-[19px] w-32" />
          <Bar className="h-4 w-4/5" />
        </div>
        <Bar className="size-9 rounded-lg" />
      </div>
      <div className="flex justify-between">
        <Bar className="h-4 w-40" />
        <Bar className="h-5 w-20 rounded-full" />
      </div>
      <div className="flex gap-2">
        <Bar className="h-[23px] w-[64px] rounded-md" />
        <Bar className="h-[23px] w-[84px] rounded-md" />
        <Bar className="h-[23px] w-[56px] rounded-md" />
      </div>
      <Bar className="h-4 w-36" />
      <div className="h-px bg-line" />
      <div className="flex gap-2">
        <Bar className="h-[41px] flex-1 rounded-lg" />
        <Bar className="h-[41px] w-28 rounded-lg" />
      </div>
    </div>
  );
}

export function TalentLoadingGrid({ label }: { readonly label: string }) {
  return (
    <div aria-busy="true">
      <span className="sr-only" role="status">
        {label}
      </span>
      <div className={TALENT_GRID}>
        {Array.from({ length: SKELETON_COUNT }, (_, index) => (
          <TalentCardSkeleton key={index} />
        ))}
      </div>
    </div>
  );
}

interface CardListProps<T> {
  readonly items: readonly T[];
  readonly keyOf: (item: T) => string;
  readonly render: (item: T) => ReactNode;
  readonly label: string;
  readonly dimmed?: boolean;
}

export function CardList<T>({ items, keyOf, render, label, dimmed = false }: CardListProps<T>) {
  return (
    <ul aria-label={label} aria-busy={dimmed || undefined} className={cn(TALENT_GRID, 'stagger transition-opacity', dimmed && 'opacity-60')}>
      {items.map((item) => (
        <li key={keyOf(item)} className="grid min-w-0">
          {render(item)}
        </li>
      ))}
    </ul>
  );
}
