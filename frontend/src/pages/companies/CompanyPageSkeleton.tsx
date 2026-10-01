import { PageContainer } from '../../components/layout/PageContainer';
import { cn } from '../../lib/cn';
import { ProjectCardSkeleton } from '../marketplace/ProjectCardSkeleton';
import { CARD, PAGE_LAYOUT } from './layout';

function Bar({ className }: { readonly className: string }) {
  return <span className={cn('block animate-pulse rounded bg-subtle', className)} />;
}

/** Placeholder shaped like the page: header card, three stat cards and a row of project cards. */
export function CompanyPageSkeleton() {
  return (
    <PageContainer className={PAGE_LAYOUT}>
      <div role="status" aria-label="Loading company" className="flex flex-col gap-8">
        <div aria-hidden className={cn(CARD, 'flex flex-col gap-5 p-6 sm:flex-row sm:gap-6 sm:p-8')}>
          <Bar className="size-[72px] shrink-0 rounded-xl" />
          <div className="flex flex-1 flex-col gap-3">
            <Bar className="h-[34px] w-48" />
            <Bar className="h-5 w-full max-w-md" />
            <Bar className="h-4 w-full max-w-lg" />
          </div>
        </div>
        <div aria-hidden className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          {[0, 1, 2].map((key) => (
            <div key={key} className={cn(CARD, 'flex flex-col gap-2 p-[19px]')}>
              <Bar className="h-[15px] w-28" />
              <Bar className="h-[29px] w-12" />
            </div>
          ))}
        </div>
        <div aria-hidden className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2].map((key) => (
            <ProjectCardSkeleton key={key} />
          ))}
        </div>
      </div>
    </PageContainer>
  );
}
