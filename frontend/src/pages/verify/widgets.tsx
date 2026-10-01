// Cross-track widget (Wave 2). Implemented by the certificates + timeline track; other tracks only place it.
import { Award } from 'lucide-react';
import { Link } from 'react-router';
import { buttonClasses } from '../../components/ui/Button';
import { cn } from '../../lib/cn';
import { certificatePath } from './certificateLinks';

export interface CertificateLinkProps {
  /** Review certificate code (12 hex characters). Renders nothing when empty. */
  readonly code: string;
  /** Visible label; defaults to "View certificate". */
  readonly label?: string;
  readonly variant?: 'link' | 'button';
  readonly className?: string;
}

const LINK_CLASS =
  'inline-flex items-center gap-1 rounded text-13 leading-4 font-semibold whitespace-nowrap text-navy hover:underline hover:underline-offset-2';

/**
 * Link to the public, printable certificate at /verify/:code: an inline text link (13px/600 navy, award icon, like
 * "View Deliverables") or a secondary 32px button.
 */
export function CertificateLink({ code, label = 'View certificate', variant = 'link', className }: CertificateLinkProps) {
  if (!code) return null;
  const classes =
    variant === 'button' ? buttonClasses({ variant: 'secondary', size: 'sm', className }) : cn(LINK_CLASS, className);
  return (
    <Link to={certificatePath(code)} className={classes}>
      <Award size={variant === 'button' ? 16 : 14} nonScalingStroke className="shrink-0" aria-hidden />
      {label}
    </Link>
  );
}
