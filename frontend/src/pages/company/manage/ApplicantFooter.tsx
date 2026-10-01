import { BadgeCheck, ExternalLink, Hourglass, Star } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import type { CompanyApplicant } from '../../../api/types';
import { Button } from '../../../components/ui/Button';
import { DueDateLabel } from '../../../components/ui/DueDateLabel';
import { PlainText, USER_LINK_REL } from '../../../components/ui/PlainText';
import { formatDate, formatRating, formatRelativeTime } from '../../../lib/format';
import { safeHttpUrl } from '../../../lib/url';
import { InviteToProjectButton } from '../../invitations/widgets';
import { MessageButton } from '../../messages/widgets';
import { TimelineButton } from '../../timeline/widgets';
import { ApplicantDecision } from '../shared/ApplicantDecision';
import { EndEngagementButton } from './EndEngagementButton';
import { ReviewModal } from './ReviewModal';

function Muted({ children }: { readonly children: ReactNode }) {
  return <span className="text-12 text-muted">{children}</span>;
}

/** Meta on the left, actions on the right; wraps on narrow cards. */
function FooterRow({ meta, actions }: { readonly meta: ReactNode; readonly actions: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">{meta}</div>
      <div className="flex flex-wrap items-center justify-end gap-2">{actions}</div>
    </div>
  );
}

function Message({ applicant }: { readonly applicant: CompanyApplicant }) {
  return <MessageButton applicationId={applicant.id} counterpartName={applicant.student.fullName} variant="icon" />;
}

/** "Activity": the application's timeline (applied, accepted, submitted, changes requested, reviewed…). */
function Activity({ applicant }: { readonly applicant: CompanyApplicant }) {
  return <TimelineButton applicationId={applicant.id} title={applicant.student.fullName} variant="link" />;
}

function InviteElsewhere({ applicant }: { readonly applicant: CompanyApplicant }) {
  return (
    <InviteToProjectButton
      student={{ id: applicant.student.id, fullName: applicant.student.fullName }}
      label="Invite to another project"
      variant="outline"
      size="sm"
    />
  );
}

function SubmittedFooter({ applicant }: { readonly applicant: CompanyApplicant }) {
  const [reviewing, setReviewing] = useState(false);
  const link = applicant.submission ? safeHttpUrl(applicant.submission.linkUrl) : null;
  const verb = applicant.revisionCount > 0 ? 'Resubmitted' : 'Submitted';
  const meta = (
    <>
      <Muted>
        {verb} {formatRelativeTime(applicant.submission?.submittedAt ?? applicant.updatedAt)}
      </Muted>
      {link && (
        <a
          href={link}
          target="_blank"
          rel={USER_LINK_REL}
          className="inline-flex items-center gap-1 text-12 font-semibold text-info-ink hover:underline"
        >
          Open submission
          <ExternalLink strokeWidth={2} nonScalingStroke className="size-3" aria-hidden />
          <span className="sr-only">(opens in a new tab)</span>
        </a>
      )}
      <Activity applicant={applicant} />
    </>
  );
  const actions = (
    <>
      <Message applicant={applicant} />
      <Button size="xs" onClick={() => setReviewing(true)} icon={<BadgeCheck strokeWidth={2} nonScalingStroke className="size-3.5" aria-hidden />}>
        Review &amp; Verify
      </Button>
      {reviewing && <ReviewModal applicant={applicant} onClose={() => setReviewing(false)} />}
    </>
  );
  return <FooterRow meta={meta} actions={actions} />;
}

function InProgressFooter({ applicant }: { readonly applicant: CompanyApplicant }) {
  const meta = (
    <>
      {applicant.dueDate ? (
        <DueDateLabel dueDate={applicant.dueDate} />
      ) : (
        <span className="inline-flex items-center gap-1.5 text-13 text-muted">
          <Hourglass strokeWidth={2} nonScalingStroke className="size-4" aria-hidden />
          Working on deliverables
        </span>
      )}
      {applicant.lastChangeRequest && <Muted>Changes requested {formatRelativeTime(applicant.lastChangeRequest.requestedAt)}</Muted>}
      <Activity applicant={applicant} />
    </>
  );
  return <FooterRow meta={meta} actions={<><Message applicant={applicant} /><EndEngagementButton applicant={applicant} /></>} />;
}

function CompletedFooter({ applicant }: { readonly applicant: CompanyApplicant }) {
  const { review } = applicant;
  const meta = review ? (
    <>
      <span className="inline-flex items-center gap-1 rounded-md bg-warning-bg px-2 py-1 text-12 font-semibold text-warning-ink">
        <Star strokeWidth={2} nonScalingStroke className="size-3.5 fill-warning text-warning" aria-hidden />
        {formatRating(review.rating)}
      </span>
      <Muted>Verified {formatDate(review.createdAt)}</Muted>
      <Activity applicant={applicant} />
    </>
  ) : (
    <>
      <Muted>Completed {formatRelativeTime(applicant.updatedAt)}</Muted>
      <Activity applicant={applicant} />
    </>
  );
  return (
    <div className="flex flex-col gap-3">
      <FooterRow meta={meta} actions={<><Message applicant={applicant} /><InviteElsewhere applicant={applicant} /></>} />
      {review?.feedback && <PlainText as="p" text={`“${review.feedback}”`} className="line-clamp-2 text-13 leading-[1.6] text-body" />}
    </div>
  );
}

function ClosedFooter({ applicant }: { readonly applicant: CompanyApplicant }) {
  const started = applicant.acceptedAt !== null;
  const label = applicant.status === 'withdrawn' ? 'Left' : started ? 'Ended' : 'Declined';
  const canInvite = applicant.status === 'declined';
  return (
    <div className="flex flex-col gap-3">
      <FooterRow
        meta={
          <>
            <Muted>
              {label} {formatRelativeTime(applicant.updatedAt)}
            </Muted>
            <Activity applicant={applicant} />
          </>
        }
        actions={<><Message applicant={applicant} />{canInvite && <InviteElsewhere applicant={applicant} />}</>}
      />
      {applicant.decisionReason && (
        <p className="text-13 leading-[1.6] text-body">
          <span className="font-semibold text-navy">Your reason: </span>
          <PlainText text={applicant.decisionReason} />
        </p>
      )}
    </div>
  );
}

/** What happens next for an applicant, by status. */
export function ApplicantFooter({ applicant }: { readonly applicant: CompanyApplicant }) {
  switch (applicant.status) {
    case 'applied':
      return (
        <FooterRow
          meta={
            <>
              <Muted>Applied {formatRelativeTime(applicant.createdAt)}</Muted>
              <Activity applicant={applicant} />
            </>
          }
          actions={<><Message applicant={applicant} /><ApplicantDecision applicant={applicant} layout="inline" /></>}
        />
      );
    case 'submitted':
      return <SubmittedFooter applicant={applicant} />;
    case 'in_progress':
      return <InProgressFooter applicant={applicant} />;
    case 'completed':
      return <CompletedFooter applicant={applicant} />;
    default:
      return <ClosedFooter applicant={applicant} />;
  }
}
