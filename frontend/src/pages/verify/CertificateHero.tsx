import { Link2, Printer, ShieldCheck } from 'lucide-react';
import type { Certificate } from '../../api/types';
import { PageContainer } from '../../components/layout/PageContainer';
import { Button, buttonClasses } from '../../components/ui/Button';
import { copyCertificateLink, linkedInAddUrl } from './certificateLinks';

interface CertificateHeroProps {
  readonly certificate: Certificate;
  /** Absolute verification URL (copied and sent to LinkedIn). */
  readonly url: string;
}

function firstName(fullName: string): string {
  return fullName.trim().split(/\s+/)[0] ?? fullName;
}

/**
 * Full-bleed navy band above the certificate (like the Skill Passport header): what this page proves, and the
 * actions Copy link, Print and Add to LinkedIn. Hidden when printing; the card overlaps its lower edge.
 */
export function CertificateHero({ certificate, url }: CertificateHeroProps) {
  return (
    <div className="bg-navy print:hidden">
      <PageContainer className="flex flex-col gap-6 pt-10 pb-32 sm:pt-12 lg:flex-row lg:items-center lg:justify-between lg:gap-10">
        <div className="flex min-w-0 flex-col items-start gap-3">
          <span className="inline-flex items-center gap-1 rounded-full bg-success-bg px-3 py-1.5 text-12 leading-[15px] font-bold whitespace-nowrap text-success-ink uppercase">
            <ShieldCheck size={14} nonScalingStroke aria-hidden />
            Verified certificate
          </span>
          <p className="text-28 leading-[34px] font-extrabold text-white">Project certificate</p>
          <p className="max-w-[640px] text-14 leading-[1.5] text-muted">
            {certificate.company.name} reviewed {firstName(certificate.student.fullName)}'s work on a real SkillBridge
            micro-project. Anyone with this link can check that the certificate is genuine.
          </p>
        </div>
        <CertificateActions certificate={certificate} url={url} />
      </PageContainer>
    </div>
  );
}

function CertificateActions({ certificate, url }: CertificateHeroProps) {
  return (
    <div className="flex flex-wrap items-center gap-3">
      <Button variant="inverse" size="md" icon={<Link2 className="size-4" aria-hidden />} onClick={() => void copyCertificateLink(url)}>
        Copy link
      </Button>
      <Button variant="inverse" size="md" icon={<Printer className="size-4" aria-hidden />} onClick={() => window.print()}>
        Print
      </Button>
      <a
        href={linkedInAddUrl(certificate, url)}
        target="_blank"
        rel="noopener noreferrer"
        className={buttonClasses({ variant: 'outline', size: 'md', className: 'shadow-none' })}
      >
        <LinkedInMark />
        Add to LinkedIn
        <span className="sr-only"> (opens in a new tab)</span>
      </a>
    </div>
  );
}

/** The LinkedIn "in" mark (lucide has no brand icons). */
function LinkedInMark() {
  return (
    <svg viewBox="0 0 24 24" className="size-4 shrink-0" fill="currentColor" aria-hidden focusable="false">
      <path d="M20.45 20.45h-3.56v-5.57c0-1.33-.02-3.04-1.85-3.04-1.85 0-2.13 1.45-2.13 2.94v5.67H9.35V9h3.41v1.56h.05c.48-.9 1.64-1.85 3.37-1.85 3.6 0 4.27 2.37 4.27 5.46v6.28ZM5.34 7.43a2.06 2.06 0 1 1 0-4.13 2.06 2.06 0 0 1 0 4.13ZM7.12 20.45H3.56V9h3.56v11.45ZM22.22 0H1.77C.79 0 0 .77 0 1.73v20.54C0 23.23.79 24 1.77 24h20.45c.98 0 1.78-.77 1.78-1.73V1.73C24 .77 23.2 0 22.22 0Z" />
    </svg>
  );
}
