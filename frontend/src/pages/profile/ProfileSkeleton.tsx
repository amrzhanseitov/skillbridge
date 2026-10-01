import { PageContainer } from '../../components/layout/PageContainer';
import { Card } from '../../components/ui/Card';
import { cn } from '../../lib/cn';

function Bar({ className }: { readonly className?: string }) {
  return <span className={cn('block rounded-md bg-subtle', className)} />;
}

function CardSkeleton({ lines = 2 }: { readonly lines?: number }) {
  return (
    <Card className="flex flex-col gap-4 p-6 sm:p-8">
      <Bar className="h-5 w-40" />
      {Array.from({ length: lines }, (_, index) => (
        <Bar key={index} className={cn('h-3.5', index === lines - 1 ? 'w-2/3' : 'w-full')} />
      ))}
    </Card>
  );
}

/** Placeholder shaped like the profile (navy header + two columns) while the payload loads. */
export function ProfileSkeleton() {
  return (
    <div role="status" aria-label="Loading profile" aria-busy="true" className="flex animate-pulse flex-col">
      <div className="bg-navy">
        <PageContainer className="flex items-center gap-6 py-10 sm:py-12">
          <span className="size-24 shrink-0 rounded-full bg-white/10" />
          <div className="flex flex-1 flex-col gap-3">
            <span className="block h-7 w-56 max-w-full rounded-md bg-white/15" />
            <span className="block h-4 w-72 max-w-full rounded-md bg-white/10" />
          </div>
        </PageContainer>
      </div>
      <PageContainer className="flex flex-col gap-6 pt-8 pb-16 sm:pt-12 sm:pb-20 lg:flex-row lg:items-start lg:gap-8">
        <div className="flex min-w-0 flex-1 flex-col gap-6">
          <CardSkeleton lines={3} />
          <CardSkeleton lines={2} />
          <CardSkeleton lines={1} />
        </div>
        <div className="flex flex-col gap-6 lg:w-[340px] lg:shrink-0 xl:w-[400px]">
          <Card className="flex flex-col gap-5 p-6 sm:p-7">
            <Bar className="h-4 w-36" />
            <Bar className="h-3.5 w-full" />
            <Bar className="h-3.5 w-full" />
            <Bar className="h-3.5 w-full" />
            <Bar className="h-[45px] w-full rounded-lg" />
          </Card>
        </div>
      </PageContainer>
    </div>
  );
}
