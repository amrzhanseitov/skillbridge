import { PageContainer } from '../../components/layout/PageContainer';
import { cn } from '../../lib/cn';
import { DETAILS_CARD, DETAILS_LAYOUT, LEFT_COLUMN, RIGHT_COLUMN } from './layout';

function Bar({ className }: { readonly className: string }) {
  return <span className={cn('block animate-pulse rounded bg-subtle', className)} />;
}

/** Loading placeholder shaped like the details layout. */
export function ProjectDetailsSkeleton() {
  return (
    <PageContainer className={DETAILS_LAYOUT} aria-busy="true">
      <span className="sr-only" role="status">
        Loading project
      </span>
      <div className={LEFT_COLUMN} aria-hidden>
        <div className={cn(DETAILS_CARD, 'flex flex-col gap-6 p-[23px] sm:p-[31px]')}>
          <div className="flex flex-col gap-3">
            <Bar className="h-4 w-40" />
            <Bar className="h-10 w-4/5" />
          </div>
          <div className="h-px bg-line" />
          <div className="flex flex-col gap-3">
            <Bar className="h-[22px] w-40" />
            <Bar className="h-4 w-full" />
            <Bar className="h-4 w-full" />
            <Bar className="h-4 w-2/3" />
          </div>
          <div className="flex flex-col gap-3">
            <Bar className="h-[19px] w-32" />
            <div className="flex gap-2">
              <Bar className="h-[23px] w-14 rounded-md" />
              <Bar className="h-[23px] w-20 rounded-md" />
              <Bar className="h-[23px] w-24 rounded-md" />
            </div>
          </div>
        </div>
        <div className={cn(DETAILS_CARD, 'flex flex-col gap-4 p-[23px] sm:p-[31px]')}>
          <Bar className="h-[22px] w-52" />
          {['w-3/4', 'w-2/3', 'w-4/5'].map((width) => (
            <div key={width} className="flex items-center gap-3">
              <Bar className="size-5 rounded-full" />
              <Bar className={cn('h-4', width)} />
            </div>
          ))}
        </div>
      </div>
      <div className={RIGHT_COLUMN} aria-hidden>
        <div className={cn(DETAILS_CARD, 'flex flex-col gap-5 p-[23px] sm:p-[27px]')}>
          {['w-16', 'w-24', 'w-20'].map((width) => (
            <div key={width} className="flex justify-between">
              <Bar className="h-4 w-16" />
              <Bar className={cn('h-4', width)} />
            </div>
          ))}
          <div className="h-px bg-line" />
          <Bar className="h-[47px] w-full rounded-lg" />
        </div>
        <div className={cn(DETAILS_CARD, 'flex flex-col gap-4 p-[23px] sm:p-[27px]')}>
          <div className="flex items-center gap-3">
            <Bar className="size-12 rounded-lg" />
            <div className="flex flex-col gap-2">
              <Bar className="h-4 w-28" />
              <Bar className="h-3 w-36" />
            </div>
          </div>
          <Bar className="h-4 w-full" />
          <Bar className="h-4 w-5/6" />
        </div>
      </div>
    </PageContainer>
  );
}
