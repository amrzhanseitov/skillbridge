import { MessageSquareQuote, Star } from 'lucide-react';
import { useId } from 'react';
import type { CompanyReviewExcerpt } from '../../api/types';
import { PlainTextContent } from '../../components/ui/PlainText';
import { cn } from '../../lib/cn';
import { formatDate } from '../../lib/format';
import { CARD, SECTION_TITLE } from './layout';

/** One excerpt: project and rating, the quoted feedback (plain text), the student's first name and the date. */
function ReviewQuote({ review }: { readonly review: CompanyReviewExcerpt }) {
  const rating = review.rating.toFixed(1);
  return (
    <li className={cn(CARD, 'flex flex-col gap-4 p-[23px]')}>
      <div className="flex items-start justify-between gap-3">
        <p className="min-w-0 text-14 font-semibold break-words text-navy">{review.projectTitle}</p>
        <span
          role="img"
          aria-label={`Rated ${rating} out of 5`}
          className="inline-flex shrink-0 items-center gap-1 text-13 font-semibold text-navy tabular-nums"
        >
          <Star size={14} nonScalingStroke className="fill-warning text-warning" aria-hidden />
          {rating}
        </span>
      </div>
      <blockquote className="flex-1">
        <p className="text-14 leading-[1.6] break-words text-body">
          “<PlainTextContent text={review.excerpt} />”
        </p>
      </blockquote>
      <p className="text-13 text-muted">
        <span className="font-semibold text-body">{review.studentFirstName}</span>
        {' · '}
        <time dateTime={review.completedAt}>{formatDate(review.completedAt)}</time>
      </p>
    </li>
  );
}

interface ReviewsSectionProps {
  readonly companyName: string;
  /** At most 3, newest first; only students with a public profile. */
  readonly reviews: readonly CompanyReviewExcerpt[];
}

/** "How we review": excerpts of the feedback the company wrote when it verified student work. */
export function ReviewsSection({ companyName, reviews }: ReviewsSectionProps) {
  const headingId = useId();
  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-5">
      <div className="flex flex-col gap-1.5">
        <h2 id={headingId} className={SECTION_TITLE}>
          How we review
        </h2>
        <p className="text-14 leading-[1.5] text-body">
          Excerpts from the feedback {companyName} wrote when verifying student work.
        </p>
      </div>
      {reviews.length > 0 ? (
        <ul className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          {reviews.map((review) => (
            <ReviewQuote key={`${review.completedAt}-${review.projectTitle}`} review={review} />
          ))}
        </ul>
      ) : (
        <div className={cn(CARD, 'flex items-center gap-4 p-6')}>
          <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-tag text-tag-ink">
            <MessageSquareQuote className="size-5" aria-hidden />
          </span>
          <div className="flex flex-col gap-1">
            <p className="text-14 font-semibold text-navy">No public reviews yet</p>
            <p className="text-13 leading-[1.5] text-body">
              Reviews appear here once {companyName} verifies a completed project.
            </p>
          </div>
        </div>
      )}
    </section>
  );
}
