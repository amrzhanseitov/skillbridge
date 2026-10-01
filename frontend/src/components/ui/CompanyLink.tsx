import type { ReactNode } from 'react';
import { Link } from 'react-router';
import type { CompanySummary } from '../../api/types';
import { cn } from '../../lib/cn';

interface CompanyLinkProps {
  readonly company: Pick<CompanySummary, 'id' | 'name'>;
  /** Defaults to the company name. */
  readonly children?: ReactNode;
  readonly className?: string;
}

/** The URL of a company's public page. */
export function companyPath(companyId: string): string {
  return `/companies/${encodeURIComponent(companyId)}`;
}

/**
 * Plain link to the public company page `/companies/:id` (Wave 2). Inherits the surrounding text style and
 * underlines on hover; the integration pass wires it into ProjectCard, CompanyCard, InvitationCard and ApplicationRow.
 */
export function CompanyLink({ company, children, className }: CompanyLinkProps) {
  return (
    <Link to={companyPath(company.id)} className={cn('rounded-sm hover:underline hover:underline-offset-2', className)}>
      {children ?? company.name}
    </Link>
  );
}
