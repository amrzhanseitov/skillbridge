import { Briefcase, CircleCheck, ShieldCheck, Star } from 'lucide-react';
import type { ReactNode } from 'react';
import { PlainTextContent } from '../../components/ui/PlainText';
import { cn } from '../../lib/cn';
import { formatRating } from '../../lib/format';

/** Small building blocks of the certificate card (CertificateCard). */

/** The SkillBridge mark as in the nav (32px navy tile + 20/800 wordmark), static: a certificate is not navigation. */
export function BrandMark() {
  return (
    <span className="flex items-center gap-2.5">
      <span className="flex size-8 items-center justify-center rounded-lg bg-navy text-white">
        <Briefcase size={18} strokeWidth={2} nonScalingStroke aria-hidden />
      </span>
      <span className="text-20 leading-6 font-extrabold tracking-[-0.5px] text-navy">SkillBridge</span>
    </span>
  );
}

/** "CERTIFICATE ID" style label: 11/600 uppercase muted with a little tracking. */
export function Eyebrow({ children, className, id }: { readonly children: ReactNode; readonly className?: string; readonly id?: string }) {
  return (
    <p id={id} className={cn('text-11 leading-[13px] font-semibold tracking-[1px] text-muted uppercase', className)}>
      {children}
    </p>
  );
}

/** One fact in the stats row: label on top, value below (a `<dt>`/`<dd>` pair). */
export function Fact({ label, children }: { readonly label: string; readonly children: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-2">
      <dt className="text-11 leading-[13px] font-semibold tracking-[1px] text-muted uppercase">{label}</dt>
      <dd className="flex items-center text-14 leading-[17px] font-semibold whitespace-nowrap text-navy sm:text-15 sm:leading-[18px]">{children}</dd>
    </div>
  );
}

/** Amber rating chip (Skill Passport style): star + "4.8 / 5.0". */
export function RatingChip({ rating }: { readonly rating: number }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-md bg-warning-bg px-2.5 py-1.5 text-13 leading-4 font-bold text-warning-ink">
      <Star size={14} nonScalingStroke className="fill-current" aria-hidden />
      {formatRating(rating)}
    </span>
  );
}

/** The skills the company verified: Figma tags with a green check. */
export function VerifiedSkillChips({ skills }: { readonly skills: readonly string[] }) {
  return (
    <ul aria-label="Verified skills" className="flex flex-wrap justify-center gap-2">
      {skills.map((skill) => (
        <li
          key={skill}
          className="inline-flex items-center gap-1.5 rounded-md bg-tag px-3 py-1.5 text-13 leading-4 font-medium text-tag-ink"
        >
          <CircleCheck size={14} nonScalingStroke className="shrink-0 text-success-ink" aria-hidden />
          {skill}
        </li>
      ))}
    </ul>
  );
}

interface FeedbackQuoteProps {
  readonly feedback: string;
  readonly companyName: string;
}

/** The company's words (an excerpt from the review), as plain text. */
export function FeedbackQuote({ feedback, companyName }: FeedbackQuoteProps) {
  return (
    <figure className="flex w-full max-w-[640px] flex-col items-center gap-2">
      <blockquote className="w-full">
        {/* The quote marks stay outside the linkified text, so a URL at the end never swallows them. */}
        <p className="text-15 leading-[1.6] break-words text-body">
          “<PlainTextContent text={feedback} />”
        </p>
      </blockquote>
      <figcaption className="text-12 leading-[15px] font-medium text-muted">Feedback from {companyName}</figcaption>
    </figure>
  );
}

/** Round green seal: "Verified by SkillBridge", issued on behalf of the company. */
export function VerifiedSeal({ companyName }: { readonly companyName: string }) {
  return (
    <div className="flex items-center gap-3 text-left">
      <span className="flex size-14 shrink-0 items-center justify-center rounded-full bg-success-bg text-success-ink ring-4 ring-success-bg/40 ring-offset-2 ring-offset-white">
        <ShieldCheck size={26} nonScalingStroke aria-hidden />
      </span>
      <div className="flex flex-col gap-1">
        <p className="text-14 leading-[17px] font-bold text-navy">Verified by SkillBridge</p>
        <p className="text-12 leading-[15px] text-muted">Issued on behalf of {companyName}</p>
      </div>
    </div>
  );
}

/** Where anyone can check this certificate (printed on paper, so it is plain text). */
export function VerificationUrl({ url }: { readonly url: string }) {
  return (
    <div className="flex flex-col gap-1 text-left sm:items-end sm:text-right">
      <Eyebrow>Verify at</Eyebrow>
      <p className="text-12 leading-[15px] font-medium break-all text-body">{url}</p>
    </div>
  );
}
