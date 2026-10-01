import { cn } from '../../lib/cn';
import { DETAILS_CARD } from './layout';

/** Figma deliverables-card: padding 32, gap 16; numbered items with 20px #EEF2F6 badges (11/700 navy), 12px gaps. */
export function DeliverablesCard({ deliverables }: { readonly deliverables: readonly string[] }) {
  return (
    <section aria-labelledby="deliverables-title" className={cn(DETAILS_CARD, 'flex flex-col gap-4 p-[23px] sm:p-[31px]')}>
      <h2 id="deliverables-title" className="text-18 font-bold text-navy">
        Expected Deliverables
      </h2>
      <ol className="flex flex-col gap-3">
        {deliverables.map((item, index) => (
          <li key={`${index}-${item}`} className="flex items-start gap-3">
            <span
              aria-hidden
              className="mt-[0.5px] flex size-5 shrink-0 items-center justify-center rounded-full bg-tag text-11 font-bold text-navy"
            >
              {index + 1}
            </span>
            <span className="min-w-0 text-14 leading-[1.5] text-body wrap-anywhere">{item}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}
