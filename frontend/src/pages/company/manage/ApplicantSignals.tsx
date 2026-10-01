import { Star } from 'lucide-react';
import type { CompanyApplicant, TalentSignals } from '../../../api/types';
import { Pill } from '../../../components/ui/Pill';
import { cn } from '../../../lib/cn';
import { applicantStatus, signalsSummary } from './applicantDisplay';

/** Status pill that also reads "Ended" / "Left" when the work stopped after it had started. */
export function ApplicantStatusPill({
  applicant,
  className,
}: {
  readonly applicant: Pick<CompanyApplicant, 'status' | 'acceptedAt'>;
  readonly className?: string;
}) {
  const status = applicantStatus(applicant);
  return (
    <Pill tone={status.tone} className={className}>
      {status.label}
    </Pill>
  );
}

/** "★ 4.8 · 3 verified projects · 10 h/week" (the star is drawn as an icon, the text keeps it for screen readers). */
export function SignalsLine({ signals, className }: { readonly signals: TalentSignals; readonly className?: string }) {
  const parts = signalsSummary(signals);
  return (
    <p className={cn('flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-12 text-body', className)}>
      {parts.map((part, index) => (
        <span key={part} className="inline-flex items-center gap-1.5">
          {index > 0 && (
            <span aria-hidden className="text-muted">
              ·
            </span>
          )}
          {part.startsWith('★') ? (
            <span className="inline-flex items-center gap-1 font-semibold text-ink">
              <Star strokeWidth={2} nonScalingStroke className="size-3 fill-warning text-warning" aria-hidden />
              <span className="sr-only">Rated</span>
              {part.slice(2)}
            </span>
          ) : (
            part
          )}
        </span>
      ))}
    </p>
  );
}
