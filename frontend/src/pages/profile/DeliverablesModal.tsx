import { ExternalLink, Link2 } from 'lucide-react';
import type { CompletedProjectEvidence, Review, Submission } from '../../api/types';
import { Button } from '../../components/ui/Button';
import { Modal } from '../../components/ui/Modal';
import { PlainText, PlainTextContent } from '../../components/ui/PlainText';
import { formatDate } from '../../lib/format';
import { isHttpUrl } from '../../lib/url';
import { displayUrl } from './profileFormat';
import { RatingBadge, SkillChipList } from './profileUi';

function SectionHeading({ children }: { readonly children: string }) {
  return <h3 className="text-12 font-semibold tracking-[0.5px] text-muted uppercase">{children}</h3>;
}

function SubmissionLink({ url }: { readonly url: string }) {
  if (!isHttpUrl(url)) {
    return <p className="rounded-lg border border-line bg-page p-3.5 text-14 break-all text-body">{url}</p>;
  }
  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      className="group flex items-center gap-3 rounded-lg border border-line bg-page p-3.5 transition-colors hover:border-navy/30 hover:bg-subtle"
    >
      <span className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-line bg-white text-navy">
        <Link2 nonScalingStroke className="size-4" aria-hidden />
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="text-14 font-semibold text-navy group-hover:underline">Open submitted work</span>
        <span className="truncate text-12 text-body">{displayUrl(url)}</span>
      </span>
      <ExternalLink nonScalingStroke className="size-4 shrink-0 text-muted" aria-hidden />
      <span className="sr-only">(opens in a new tab)</span>
    </a>
  );
}

function SubmissionSection({ submission }: { readonly submission: Submission | null }) {
  if (!submission) {
    return (
      <section className="flex flex-col gap-3">
        <SectionHeading>Submission</SectionHeading>
        <p className="text-14 text-body">No submission link was recorded for this project.</p>
      </section>
    );
  }
  const notes = submission.notes.trim();
  return (
    <section className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-3">
        <SectionHeading>Submission</SectionHeading>
        <span className="text-12 text-muted">Submitted {formatDate(submission.submittedAt)}</span>
      </div>
      <SubmissionLink url={submission.linkUrl} />
      <div className="flex flex-col gap-1.5">
        <p className="text-13 font-semibold text-navy">Notes</p>
        {notes ? (
          <PlainText as="p" text={notes} className="text-14 leading-[1.6] text-body" />
        ) : (
          <p className="text-14 text-muted">No notes were added.</p>
        )}
      </div>
    </section>
  );
}

function ReviewSection({ review, companyName }: { readonly review: Review; readonly companyName: string }) {
  return (
    <section className="flex flex-col gap-3 border-t border-line pt-5">
      <div className="flex items-center justify-between gap-3">
        <SectionHeading>Company review</SectionHeading>
        <RatingBadge rating={review.rating} />
      </div>
      <blockquote className="rounded-lg border-l-[3px] border-success bg-page px-4 py-3.5 text-14 leading-[1.6] whitespace-pre-line break-words text-body">
        <PlainTextContent text={review.feedback} />
      </blockquote>
      {review.verifiedSkills.length > 0 && (
        <div className="flex flex-col gap-2">
          <p className="text-13 font-semibold text-navy">Verified skills</p>
          <SkillChipList skills={review.verifiedSkills} label="Verified skills" />
        </div>
      )}
      <p className="text-12 text-muted">
        Reviewed by {companyName} on {formatDate(review.createdAt)}
      </p>
    </section>
  );
}

interface DeliverablesModalProps {
  readonly evidence: CompletedProjectEvidence;
  readonly open: boolean;
  readonly onClose: () => void;
}

/** Submitted link + notes and the company's review for one completed project. */
export function DeliverablesModal({ evidence, open, onClose }: DeliverablesModalProps) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={evidence.project.title}
      description={`${evidence.company.name} · Completed ${formatDate(evidence.completedAt)}`}
      footer={
        <Button variant="secondary" size="md" onClick={onClose}>
          Close
        </Button>
      }
    >
      <div className="flex flex-col gap-5">
        <SubmissionSection submission={evidence.submission} />
        <ReviewSection review={evidence.review} companyName={evidence.company.name} />
      </div>
    </Modal>
  );
}
