import { PageContainer } from '../../components/layout/PageContainer';

/** Grey placeholder shaped like the navy band and the certificate card, shown while the certificate loads. */
export function CertificateSkeleton() {
  return (
    <div role="status" aria-label="Loading certificate" className="flex flex-col">
      <div className="bg-navy">
        <PageContainer className="flex flex-col gap-3 pt-12 pb-32">
          <span className="h-[27px] w-44 animate-pulse rounded-full bg-white/10" />
          <span className="h-8 w-64 animate-pulse rounded bg-white/10" />
          <span className="h-4 w-[min(560px,80vw)] animate-pulse rounded bg-white/10" />
        </PageContainer>
      </div>
      <PageContainer className="flex justify-center pb-20">
        <div className="-mt-24 w-full max-w-[880px] rounded-xl border border-line bg-white p-3 shadow-card">
          <div className="flex animate-pulse flex-col items-center gap-5 rounded-lg border border-line px-5 py-10 sm:px-12">
            <div className="flex w-full justify-between">
              <span className="h-8 w-36 rounded-lg bg-subtle" />
              <span className="h-8 w-28 rounded bg-subtle" />
            </div>
            <span className="mt-4 h-3 w-48 rounded bg-subtle" />
            <span className="h-9 w-[min(360px,70vw)] rounded bg-subtle" />
            <span className="h-5 w-[min(420px,75vw)] rounded bg-subtle" />
            <span className="h-7 w-40 rounded bg-subtle" />
            <span className="mt-4 h-20 w-full rounded-lg bg-subtle" />
            <span className="h-12 w-[min(560px,80vw)] rounded bg-subtle" />
          </div>
        </div>
      </PageContainer>
    </div>
  );
}
