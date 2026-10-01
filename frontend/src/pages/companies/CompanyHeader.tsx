import { Briefcase, CalendarDays, ExternalLink, Globe, MapPin, Users, type LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import type { CompanyDetails } from '../../api/types';
import { CompanyLogo } from '../../components/ui/Avatar';
import { VerifiedTag } from '../../components/ui/Badges';
import { PlainText } from '../../components/ui/PlainText';
import { cn } from '../../lib/cn';
import { safeHttpUrl } from '../../lib/url';
import { memberSinceLabel, teamSizeLabel, websiteLabel } from './companyText';
import { CARD } from './layout';

interface MetaItemProps {
  readonly icon: LucideIcon;
  readonly children: ReactNode;
}

function MetaItem({ icon: Icon, children }: MetaItemProps) {
  return (
    <li className="flex min-w-0 items-center gap-1.5 text-14 text-body">
      <Icon size={16} nonScalingStroke className="shrink-0 text-muted" aria-hidden />
      <span className="min-w-0 break-words">{children}</span>
    </li>
  );
}

function WebsiteLink({ url }: { readonly url: string }) {
  const href = safeHttpUrl(url);
  const label = websiteLabel(url);
  if (!href || !label) return null;
  return (
    <MetaItem icon={Globe}>
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex items-center gap-1 rounded font-medium text-body transition-colors hover:text-navy hover:underline"
      >
        {label}
        <ExternalLink size={12} nonScalingStroke className="text-muted" aria-hidden />
        <span className="sr-only">(opens in a new tab)</span>
      </a>
    </MetaItem>
  );
}

interface CompanyMetaProps {
  readonly company: CompanyDetails;
  readonly memberSince: string;
}

/** Industry · website · headquarters · team size · join date; unset fields are skipped. */
function CompanyMeta({ company, memberSince }: CompanyMetaProps) {
  const teamSize = teamSizeLabel(company.teamSize);
  const since = memberSinceLabel(memberSince);
  return (
    <ul aria-label="Company details" className="flex flex-wrap items-center gap-x-6 gap-y-2">
      {company.industry && <MetaItem icon={Briefcase}>{company.industry}</MetaItem>}
      <WebsiteLink url={company.website} />
      {company.headquarters && <MetaItem icon={MapPin}>{company.headquarters}</MetaItem>}
      {teamSize && <MetaItem icon={Users}>{teamSize}</MetaItem>}
      {since && <MetaItem icon={CalendarDays}>{since}</MetaItem>}
    </ul>
  );
}

interface CompanyHeaderProps {
  readonly company: CompanyDetails;
  readonly memberSince: string;
}

/**
 * White header card: 72px logo, name (28/800) with the VerifiedTag for verified companies only (no "Unverified"
 * pill, decisions.md), the tagline, the meta row and the "About" text. Brand text renders as plain text.
 */
export function CompanyHeader({ company, memberSince }: CompanyHeaderProps) {
  const tagline = company.tagline.trim();
  const description = company.description.trim();
  return (
    <section aria-label={`About ${company.name}`} className={cn(CARD, 'flex flex-col gap-6 p-6 sm:p-8')}>
      <div className="flex flex-col items-start gap-5 sm:flex-row sm:gap-6">
        <CompanyLogo company={company} size={72} />
        <div className="flex min-w-0 flex-1 flex-col gap-3">
          <div className="flex flex-col gap-2">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
              <h1 className="text-28 leading-[34px] font-extrabold break-words text-navy">{company.name}</h1>
              {company.isVerified && <VerifiedTag />}
            </div>
            {tagline && <PlainText as="p" text={tagline} className="text-16 leading-[1.5] text-body" />}
          </div>
          <CompanyMeta company={company} memberSince={memberSince} />
        </div>
      </div>
      {description && (
        <>
          <div className="h-px bg-line" aria-hidden />
          <PlainText as="p" text={description} className="max-w-[800px] text-14 leading-[1.6] text-body wrap-anywhere" />
        </>
      )}
    </section>
  );
}
