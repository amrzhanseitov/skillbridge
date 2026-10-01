import { ShieldAlert } from 'lucide-react';
import { VerifiedTag } from '../../components/ui/Badges';
import { PlainText } from '../../components/ui/PlainText';
import { cn } from '../../lib/cn';
import { SAFETY_HINT } from './invitationCopy';

/** Small pieces shared by the InvitationCard and the project page banner. */

/** Neutral counterpart of VerifiedTag (same metrics) for companies SkillBridge has not verified yet. */
export function NotVerifiedChip({ className }: { readonly className?: string }) {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded bg-subtle px-1.5 py-0.5 text-10 font-semibold whitespace-nowrap text-body uppercase',
        className,
      )}
    >
      Not verified yet
    </span>
  );
}

export function CompanyTrustTag({ isVerified }: { readonly isVerified: boolean }) {
  return isVerified ? <VerifiedTag className="shrink-0" /> : <NotVerifiedChip className="shrink-0" />;
}

/** Shown next to invitations from unverified companies (a company can rename itself to anything). */
export function SafetyHint({ companyName, className }: { readonly companyName: string; readonly className?: string }) {
  return (
    <p className={cn('flex items-start gap-2 rounded-lg bg-subtle px-3.5 py-2.5 text-13 leading-[1.5] text-body', className)}>
      <ShieldAlert size={16} nonScalingStroke className="mt-0.5 size-4 shrink-0 text-muted" aria-hidden />
      <span>
        {companyName} is not verified by SkillBridge yet. {SAFETY_HINT}
      </span>
    </p>
  );
}

interface QuotedMessageProps {
  readonly message: string;
  /** "Sarah Chen, Stripe", or just the company when the sender's account is gone. */
  readonly signature: string;
  readonly className?: string;
}

/** The recruiter's personal note: info-coloured left rule on the page background, signed below. */
export function QuotedMessage({ message, signature, className }: QuotedMessageProps) {
  if (message.trim() === '') return null;
  return (
    <figure className={cn('flex flex-col gap-2 rounded-r-lg border-l-[3px] border-info bg-page px-4 py-3', className)}>
      <blockquote>
        <PlainText as="p" text={message} className="text-14 leading-[1.6] text-ink" />
      </blockquote>
      <figcaption className="text-13 font-medium text-body">— {signature}</figcaption>
    </figure>
  );
}

export function signatureOf(invitedBy: { readonly fullName: string } | null, companyName: string): string {
  return invitedBy ? `${invitedBy.fullName}, ${companyName}` : companyName;
}
