import { useId } from 'react';
import type { Certificate } from '../../api/types';
import { CompanyLogo } from '../../components/ui/Avatar';
import { VerifiedTag } from '../../components/ui/Badges';
import { CompanyLink } from '../../components/ui/CompanyLink';
import { cn } from '../../lib/cn';
import { formatDate, formatWeeksLower } from '../../lib/format';
import { BrandMark, Eyebrow, Fact, FeedbackQuote, RatingChip, VerificationUrl, VerifiedSeal, VerifiedSkillChips } from './CertificateParts';

interface CertificateCardProps {
  readonly certificate: Certificate;
  /** Absolute verification URL (printed in the footer). */
  readonly url: string;
  readonly className?: string;
}

/**
 * The printable certificate: a white card with an inner frame. Brand + certificate ID on top, the student's name as
 * the page heading, the project and company, rating / completion date / duration, verified skills, the company's
 * feedback and the "Verified by SkillBridge" seal with the verification URL.
 */
export function CertificateCard({ certificate, url, className }: CertificateCardProps) {
  const eyebrowId = useId();
  const nameId = useId();
  return (
    <article
      aria-labelledby={`${eyebrowId} ${nameId}`}
      className={cn(
        'rounded-xl border border-line bg-white p-2.5 shadow-card [print-color-adjust:exact] sm:p-3 print:shadow-none',
        className,
      )}
    >
      <div className="flex flex-col items-center gap-8 rounded-lg border border-line px-5 py-7 text-center sm:px-12 sm:py-10">
        <div className="flex w-full items-center justify-between gap-4">
          <BrandMark />
          <div className="flex flex-col items-end gap-1">
            <Eyebrow>Certificate ID</Eyebrow>
            <p className="font-mono text-13 leading-4 font-semibold tracking-[1px] text-navy">{certificate.code}</p>
          </div>
        </div>
        <Recipient certificate={certificate} eyebrowId={eyebrowId} nameId={nameId} />
        <dl className="grid w-full grid-cols-3 gap-2 border-y border-line py-6 sm:gap-4">
          <Fact label="Rating">
            <RatingChip rating={certificate.rating} />
          </Fact>
          <Fact label="Completed">
            <time dateTime={certificate.issuedAt}>{formatDate(certificate.issuedAt)}</time>
          </Fact>
          <Fact label="Duration">{formatWeeksLower(certificate.project.durationWeeks)}</Fact>
        </dl>
        {certificate.verifiedSkills.length > 0 && (
          <section className="flex flex-col items-center gap-3" aria-label="Skills verified by the company">
            <Eyebrow>Verified skills</Eyebrow>
            <VerifiedSkillChips skills={certificate.verifiedSkills} />
          </section>
        )}
        {certificate.feedback && <FeedbackQuote feedback={certificate.feedback} companyName={certificate.company.name} />}
        <div className="flex w-full flex-col items-start gap-5 border-t border-line pt-6 sm:flex-row sm:items-center sm:justify-between">
          <VerifiedSeal companyName={certificate.company.name} />
          <VerificationUrl url={url} />
        </div>
      </div>
    </article>
  );
}

interface RecipientProps {
  readonly certificate: Certificate;
  readonly eyebrowId: string;
  readonly nameId: string;
}

/** "This certifies that <name> successfully completed <project> for <company>". */
function Recipient({ certificate, eyebrowId, nameId }: RecipientProps) {
  const { company } = certificate;
  return (
    <div className="flex flex-col items-center gap-3">
      <p id={eyebrowId} className="text-12 leading-[15px] font-bold tracking-[1.5px] text-success-ink uppercase">
        Verified project certificate
      </p>
      <p className="text-14 leading-[17px] text-body">This certifies that</p>
      <h1 id={nameId} className="text-28 leading-[34px] font-extrabold break-words text-navy sm:text-32 sm:leading-[39px]">
        {certificate.student.fullName}
      </h1>
      <p className="text-14 leading-[17px] text-body">successfully completed the micro-project</p>
      <p className="max-w-[600px] text-20 leading-6 font-bold break-words text-navy">{certificate.project.title}</p>
      <div className="flex flex-wrap items-center justify-center gap-x-2 gap-y-1.5 pt-1">
        <span className="text-14 leading-[17px] text-body">for</span>
        <CompanyLogo company={company} size={28} />
        <CompanyLink company={company} className="text-16 leading-[19px] font-semibold text-navy" />
        {company.isVerified && <VerifiedTag />}
      </div>
    </div>
  );
}
