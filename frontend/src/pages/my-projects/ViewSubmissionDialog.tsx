import { Clock, ExternalLink } from 'lucide-react';
import type { ReactNode } from 'react';
import type { MyApplication } from '../../api/types';
import { Button } from '../../components/ui/Button';
import { Modal } from '../../components/ui/Modal';
import { formatDate } from '../../lib/format';
import { isHttpUrl } from '../../lib/url';

interface ViewSubmissionDialogProps {
  readonly application: MyApplication;
  readonly onClose: () => void;
}

/** Read-only view of what the student submitted, while the company has not reviewed it yet. */
export function ViewSubmissionDialog({ application, onClose }: ViewSubmissionDialogProps) {
  const { submission, project } = application;
  const companyName = project.company.name;

  return (
    <Modal
      open
      onClose={onClose}
      title="Your submission"
      description={`${project.title} · ${companyName}`}
      footer={
        <Button variant="secondary" onClick={onClose}>
          Close
        </Button>
      }
    >
      <div className="flex flex-col gap-5">
        {submission ? (
          <dl className="flex flex-col gap-4">
            <Detail label="Submitted">
              <time dateTime={submission.submittedAt}>{formatDate(submission.submittedAt)}</time>
            </Detail>
            <Detail label="Link to your work">
              <SubmissionLink href={submission.linkUrl} />
            </Detail>
            <Detail label={`Notes for ${companyName}`}>
              {submission.notes ? (
                <span className="whitespace-pre-line">{submission.notes}</span>
              ) : (
                <span className="text-muted">No notes were added.</span>
              )}
            </Detail>
          </dl>
        ) : (
          <p className="text-14 text-body">The submission details are not available.</p>
        )}
        <p className="flex items-center gap-2.5 rounded-lg bg-info-bg px-4 py-3 text-14 font-medium text-info-ink">
          <Clock className="size-4 shrink-0" aria-hidden />
          <span>Waiting for {companyName} to review your work</span>
        </p>
      </div>
    </Modal>
  );
}

function Detail({ label, children }: { readonly label: string; readonly children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5">
      <dt className="text-12 font-semibold tracking-[0.5px] text-muted uppercase">{label}</dt>
      <dd className="text-14 leading-[1.5] break-words text-ink">{children}</dd>
    </div>
  );
}

function SubmissionLink({ href }: { readonly href: string }) {
  if (!isHttpUrl(href)) return <span className="break-all">{href}</span>;
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex max-w-full items-center gap-1.5 font-medium text-info-ink hover:underline"
    >
      <span className="break-all">{href}</span>
      <ExternalLink className="size-3.5 shrink-0" aria-hidden />
      <span className="sr-only">(opens in a new tab)</span>
    </a>
  );
}
