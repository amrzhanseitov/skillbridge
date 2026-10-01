import { useState } from 'react';
import type { CompanySummary } from '../../api/types';
import { cn } from '../../lib/cn';
import { initials } from '../../lib/format';

const FALLBACK_TONES = [
  'bg-[#E0E7FF] text-[#3730A3]',
  'bg-[#DCFCE7] text-[#166534]',
  'bg-[#FEF3C7] text-[#92400E]',
  'bg-[#FCE7F3] text-[#9D174D]',
  'bg-[#E0F2FE] text-[#075985]',
  'bg-[#EDE9FE] text-[#5B21B6]',
] as const;

function toneFor(name: string): string {
  const hash = [...name].reduce((sum, char) => sum + char.charCodeAt(0), 0);
  return FALLBACK_TONES[hash % FALLBACK_TONES.length] ?? FALLBACK_TONES[0];
}

interface AvatarProps {
  readonly name: string;
  readonly src?: string | null;
  /** Diameter in px (Figma: 36 in the nav, 120–134 in profile headers). */
  readonly size?: number;
  readonly className?: string;
}

/** Round photo, or coloured initials when there is no photo (or it fails to load). */
export function Avatar({ name, src, size = 36, className }: AvatarProps) {
  const [failed, setFailed] = useState(false);
  const style = { width: size, height: size, fontSize: Math.max(11, Math.round(size * 0.38)) };
  if (src && !failed) {
    return (
      <img
        src={src}
        alt={name}
        width={size}
        height={size}
        style={style}
        onError={() => setFailed(true)}
        className={cn('shrink-0 rounded-full object-cover', className)}
      />
    );
  }
  return (
    <span
      role="img"
      aria-label={name}
      style={style}
      className={cn('inline-flex shrink-0 items-center justify-center rounded-full font-semibold', toneFor(name), className)}
    >
      {initials(name)}
    </span>
  );
}

interface CompanyLogoProps {
  readonly company: Pick<CompanySummary, 'name' | 'logoUrl'>;
  readonly size?: number;
  readonly className?: string;
}

/** Company logo image, or a navy rounded square with the company initial (Figma placeholder style). */
export function CompanyLogo({ company, size = 48, className }: CompanyLogoProps) {
  const radius = Math.max(4, Math.round(size / 6)); // 8px at 48px, as in Figma
  if (company.logoUrl) {
    return (
      <img
        src={company.logoUrl}
        alt={`${company.name} logo`}
        width={size}
        height={size}
        style={{ width: size, height: size, borderRadius: radius }}
        className={cn('shrink-0 object-cover', className)}
      />
    );
  }
  return (
    <span
      role="img"
      aria-label={`${company.name} logo`}
      style={{ width: size, height: size, borderRadius: radius, fontSize: Math.round(size * 0.42) }}
      className={cn('inline-flex shrink-0 items-center justify-center bg-navy font-extrabold text-white', className)}
    >
      {company.name.trim().charAt(0).toUpperCase() || '?'}
    </span>
  );
}
