import { PageContainer } from '../../components/layout/PageContainer';
import { Card } from '../../components/ui/Card';

const SKILL_ROWS = [0, 1, 2] as const;
const EVIDENCE_CARDS = [0, 1] as const;

/** Loading placeholder shaped like the passport: navy header band, skills card and two feedback cards. */
export function PassportSkeleton() {
  return (
    <div aria-busy="true">
      <p role="status" className="sr-only">
        Loading Skill Passport
      </p>
      <div className="bg-navy" aria-hidden>
        <PageContainer className="flex animate-pulse flex-col items-start gap-6 py-12 sm:flex-row sm:items-center sm:gap-8">
          <span className="size-24 shrink-0 rounded-full bg-white/10" />
          <div className="flex w-full max-w-[800px] flex-col gap-3">
            <span className="h-[34px] w-80 max-w-full rounded-md bg-white/10" />
            <span className="h-4 w-[420px] max-w-full rounded bg-white/10" />
            <span className="h-3.5 w-full rounded bg-white/10" />
            <span className="h-3.5 w-2/3 rounded bg-white/10" />
          </div>
        </PageContainer>
      </div>
      <PageContainer aria-hidden className="flex animate-pulse flex-col gap-8 pt-12 pb-20 lg:flex-row lg:items-start">
        <Card className="flex flex-col gap-6 p-5 sm:p-[31px] lg:w-[400px] lg:shrink-0 xl:w-[520px]">
          <span className="h-6 w-56 rounded bg-subtle" />
          {SKILL_ROWS.map((key) => (
            <div key={key} className="flex flex-col gap-2">
              <span className="h-4 w-40 rounded bg-subtle" />
              <span className="h-3 w-52 rounded bg-subtle" />
              <span className="h-2 w-full rounded bg-subtle" />
            </div>
          ))}
        </Card>
        <div className="flex min-w-0 flex-1 flex-col gap-6">
          <span className="h-6 w-72 max-w-full rounded bg-subtle" />
          {EVIDENCE_CARDS.map((key) => (
            <Card key={key} className="flex flex-col gap-4 p-5 sm:p-[27px]">
              <div className="flex items-center justify-between gap-4">
                <div className="flex flex-col gap-2">
                  <span className="h-4 w-72 max-w-full rounded bg-subtle" />
                  <span className="h-3.5 w-28 rounded bg-subtle" />
                </div>
                <span className="h-[27px] w-[87px] rounded-md bg-subtle" />
              </div>
              <span className="h-px bg-line" />
              <span className="h-3.5 w-full rounded bg-subtle" />
              <span className="h-3.5 w-3/4 rounded bg-subtle" />
            </Card>
          ))}
        </div>
      </PageContainer>
    </div>
  );
}
