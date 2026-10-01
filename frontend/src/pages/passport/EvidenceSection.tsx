import { ClipboardList, Star } from 'lucide-react';
import { useId } from 'react';
import { Link } from 'react-router';
import type { CompletedProjectEvidence } from '../../api/types';
import { VerifiedTag } from '../../components/ui/Badges';
import { Card } from '../../components/ui/Card';
import { EmptyState } from '../../components/ui/PageState';
import { PlainText } from '../../components/ui/PlainText';
import { cn } from '../../lib/cn';
import { formatRating } from '../../lib/format';
import { CertificateLink } from '../verify/widgets';

interface EvidenceSectionProps {
  readonly items: readonly CompletedProjectEvidence[];
  readonly isOwner: boolean;
  readonly className?: string;
}

/** Right column: "Completed Project Evidence" + one company feedback card per completed project (newest first). */
export function EvidenceSection({ items, isOwner, className }: EvidenceSectionProps) {
  const headingId = useId();
  return (
    <section aria-labelledby={headingId} className={cn('flex flex-col gap-6', className)}>
      <h2 id={headingId} className="text-20 leading-6 font-extrabold text-navy">
        Completed Project Evidence
      </h2>
      {items.length === 0 ? (
        <Card>
          <EmptyState
            icon={<ClipboardList className="size-6" aria-hidden />}
            title="Complete a project to collect company feedback"
            description={
              isOwner
                ? 'When a company reviews your submission, its rating and written feedback appear here as proof of your work.'
                : 'Company ratings and feedback appear here once this student completes a project.'
            }
          />
        </Card>
      ) : (
        <ul className="flex flex-col gap-6">
          {items.map((item) => (
            <li key={item.applicationId}>
              <EvidenceCard item={item} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/**
 * Figma feedback-card: 28px padding incl. border, 16px gaps, header (title/company ↔ rating), divider, quote 14px/1.5.
 * The company line ends with "· View certificate" (the public, verifiable certificate of this review).
 */
function EvidenceCard({ item }: { readonly item: CompletedProjectEvidence }) {
  return (
    <Card className="flex flex-col gap-4 p-5 sm:p-[27px]">
      <div className="flex flex-col items-start gap-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
        <div className="flex min-w-0 flex-col gap-1">
          <h3 className="text-16 leading-[19px] font-bold text-navy">
            <Link to={`/projects/${item.project.id}`} className="hover:underline">
              {item.project.title}
            </Link>
          </h3>
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-14 leading-[17px] font-medium text-body">{item.company.name}</span>
            {item.company.isVerified && <VerifiedTag />}
            {item.review.certificateCode && (
              <span className="inline-flex items-center gap-1.5">
                <span aria-hidden className="px-0.5 text-14 leading-[17px] text-muted">
                  ·
                </span>
                <CertificateLink code={item.review.certificateCode} />
              </span>
            )}
          </div>
        </div>
        <RatingBadge rating={item.review.rating} />
      </div>
      <div aria-hidden className="h-px bg-line" />
      <blockquote className="text-14 leading-[1.5] break-words text-body">
        <PlainText as="p" text={`"${item.review.feedback}"`} />
      </blockquote>
    </Card>
  );
}

/** Amber rating chip: #FEF3C7, radius 6, padding 6×10, 14px star, 12/700 #B45309. */
function RatingBadge({ rating }: { readonly rating: number }) {
  return (
    <span className="inline-flex shrink-0 items-center gap-1 rounded-md bg-warning-bg px-2.5 py-1.5 text-12 leading-[15px] font-bold whitespace-nowrap text-warning-ink">
      <Star size={14} nonScalingStroke aria-hidden />
      <span className="sr-only">Rating: </span>
      {formatRating(rating)}
    </span>
  );
}
