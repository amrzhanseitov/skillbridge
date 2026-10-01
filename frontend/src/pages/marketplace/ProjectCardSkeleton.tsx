import { cn } from '../../lib/cn';

function Bar({ className }: { readonly className: string }) {
  return <span className={cn('block animate-pulse rounded bg-subtle', className)} />;
}

/** Placeholder with the exact box sizes of a two-line-title ProjectCard (288px tall at 1440). */
export function ProjectCardSkeleton() {
  return (
    <div aria-hidden className="flex h-full flex-col gap-4 rounded-xl border border-line bg-white p-[23px] shadow-card">
      <div className="flex flex-col gap-2">
        <Bar className="h-[17px] w-28" />
        <div className="flex flex-col gap-1.5 py-[3px]">
          <Bar className="h-4 w-full" />
          <Bar className="h-4 w-3/5" />
        </div>
      </div>
      <div className="flex gap-2">
        <Bar className="h-[23px] w-[55px] rounded-md" />
        <Bar className="h-[23px] w-[74px] rounded-md" />
        <Bar className="h-[23px] w-[93px] rounded-md" />
      </div>
      <div className="h-px bg-line" />
      <div className="flex flex-col gap-2.5">
        <div className="flex justify-between">
          <Bar className="h-4 w-[73px]" />
          <Bar className="h-4 w-[68px]" />
        </div>
        <div className="flex justify-between">
          <Bar className="h-4 w-[116px]" />
          <Bar className="h-4 w-[140px]" />
        </div>
      </div>
      <Bar className="h-[41px] w-full rounded-lg" />
    </div>
  );
}
