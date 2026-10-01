import { ExternalLink, Globe } from 'lucide-react';
import type { CompanyDetails } from '../../api/types';
import { CompanyLogo } from '../../components/ui/Avatar';
import { VerifiedTag } from '../../components/ui/Badges';
import { PlainText } from '../../components/ui/PlainText';
import { cn } from '../../lib/cn';
import { DETAILS_CARD, websiteLabel } from './layout';

/** Figma company-card: padding 28, gap 16 — 48px logo, name + verified, industry, description (13px, 160% ≈ 21px). */
export function CompanyCard({ company }: { readonly company: CompanyDetails }) {
  const website = websiteLabel(company.website);
  return (
    <section aria-label={`About ${company.name}`} className={cn(DETAILS_CARD, 'flex flex-col gap-4 p-[23px] sm:p-[27px]')}>
      <div className="flex min-w-0 items-center gap-3">
        {/* Figma logo radius is 8px; CompanyLogo sets ~22% inline, so force it. */}
        <CompanyLogo company={company} size={48} className="rounded-lg!" />
        <div className="flex min-w-0 flex-col gap-0.5">
          <div className="flex min-w-0 items-center gap-1.5">
            <h2 className="truncate text-14 font-medium text-body">{company.name}</h2>
            {company.isVerified && <VerifiedTag className="shrink-0" />}
          </div>
          {company.industry && <p className="truncate text-12 text-muted">{company.industry}</p>}
        </div>
      </div>
      {company.description && (
        <PlainText as="p" text={company.description} className="text-13 leading-[21px] text-body wrap-anywhere" />
      )}
      {website && (
        <a
          href={company.website}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 self-start rounded text-13 font-medium text-body transition-colors hover:text-navy hover:underline"
        >
          <Globe size={14} nonScalingStroke className="text-muted" aria-hidden />
          {website}
          <ExternalLink size={12} nonScalingStroke className="text-muted" aria-hidden />
          <span className="sr-only">(opens in a new tab)</span>
        </a>
      )}
    </section>
  );
}
