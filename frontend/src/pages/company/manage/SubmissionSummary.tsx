import { ExternalLink, Link2 } from 'lucide-react';
import type { Submission } from '../../../api/types';
import { PlainText, USER_LINK_REL } from '../../../components/ui/PlainText';
import { formatRelativeTime } from '../../../lib/format';
import { safeHttpUrl } from '../../../lib/url';

/** The submitted link and notes, as shown at the top of the review dialog. */
export function SubmissionSummary({ submission }: { readonly submission: Submission | null }) {
  if (!submission) {
    return <p className="rounded-lg border border-line bg-page p-4 text-14 text-muted">No submission details were provided.</p>;
  }
  const href = safeHttpUrl(submission.linkUrl);
  return (
    <section aria-label="Submission" className="flex flex-col gap-3 rounded-lg border border-line bg-page p-[15px]">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-12 font-semibold text-muted uppercase">Submission</h3>
        <span className="text-12 text-muted">Submitted {formatRelativeTime(submission.submittedAt)}</span>
      </div>
      {href ? (
        <a
          href={href}
          target="_blank"
          rel={USER_LINK_REL}
          className="flex items-start gap-2 text-14 font-semibold break-all text-info-ink hover:underline"
        >
          <Link2 strokeWidth={2} nonScalingStroke className="mt-0.5 size-4 shrink-0" aria-hidden />
          <span>{submission.linkUrl}</span>
          <ExternalLink strokeWidth={2} nonScalingStroke className="mt-0.5 size-3.5 shrink-0" aria-hidden />
          <span className="sr-only">(opens in a new tab)</span>
        </a>
      ) : (
        <p className="text-14 break-all text-body">{submission.linkUrl}</p>
      )}
      {submission.notes && <PlainText as="p" text={submission.notes} className="text-14 leading-[1.6] text-body" />}
    </section>
  );
}
