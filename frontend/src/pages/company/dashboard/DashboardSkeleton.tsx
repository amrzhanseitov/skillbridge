const BLOCK = 'animate-pulse rounded-xl border border-line bg-white';

/** Placeholder shaped like the stats deck and the two console cards. */
export function DashboardSkeleton() {
  return (
    <div role="status" aria-label="Loading company console" className="flex flex-col gap-8">
      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {[0, 1, 2].map((key) => (
          <div key={key} className={`${BLOCK} h-[111px]`} />
        ))}
      </div>
      <div className="flex flex-col gap-8 lg:flex-row lg:items-start">
        <div className={`${BLOCK} h-[214px] lg:flex-1`} />
        <div className={`${BLOCK} h-[390px] lg:w-[400px] xl:w-[480px]`} />
      </div>
    </div>
  );
}
