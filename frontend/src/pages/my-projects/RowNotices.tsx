import { MessageSquareWarning } from 'lucide-react';
import { useId } from 'react';
import type { MyApplication } from '../../api/types';
import { ClampedText } from '../../components/ui/ClampedText';
import { PlainText } from '../../components/ui/PlainText';
import { formatShortDate } from '../../lib/format';
import { activeChangeRequest, companyFeedback, revisionRound } from './rowState';

/** Notes under a My Projects row: the company's change request (warning) or its decline / end feedback. */
export function RowNotices({ application }: { readonly application: MyApplication }) {
  const changeRequest = activeChangeRequest(application);
  const feedback = companyFeedback(application);
  const companyName = application.project.company.name;
  if (changeRequest) {
    return <ChangeRequestBanner application={application} note={changeRequest.note} requestedAt={changeRequest.requestedAt} />;
  }
  if (feedback) return <CompanyFeedback companyName={companyName} feedback={feedback} />;
  return null;
}

interface ChangeRequestBannerProps {
  readonly application: MyApplication;
  readonly note: string;
  readonly requestedAt: string;
}

/** Warning banner: "Changes requested by Stripe · Round 1 of 2 · Sep 24" and the note (plain text). */
function ChangeRequestBanner({ application, note, requestedAt }: ChangeRequestBannerProps) {
  const titleId = useId();
  return (
    <section
      aria-labelledby={titleId}
      className="flex gap-3 rounded-lg border border-warning/40 bg-warning-bg px-4 py-3"
    >
      <MessageSquareWarning size={18} nonScalingStroke className="mt-px shrink-0 text-warning-ink" aria-hidden />
      <div className="flex min-w-0 flex-col gap-1.5">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-12 leading-[15px] text-warning-ink">
          <h3 id={titleId} className="text-14 leading-[17px] font-semibold">
            Changes requested by {application.project.company.name}
          </h3>
          <span>{revisionRound(application)}</span>
          <span aria-hidden>·</span>
          <time dateTime={requestedAt}>{formatShortDate(requestedAt)}</time>
        </div>
        <PlainText as="p" text={note} className="text-14 leading-[1.5] text-ink" />
      </div>
    </section>
  );
}

interface CompanyFeedbackProps {
  readonly companyName: string;
  readonly feedback: string;
}

/** "Feedback from Stripe": the decline or end-engagement reason, clamped to two lines. */
function CompanyFeedback({ companyName, feedback }: CompanyFeedbackProps) {
  return (
    <div className="flex flex-col gap-1.5 rounded-lg bg-page px-4 py-3">
      <p className="text-12 leading-[15px] font-semibold tracking-[0.5px] text-muted uppercase">
        Feedback from {companyName}
      </p>
      <ClampedText text={feedback} />
    </div>
  );
}
