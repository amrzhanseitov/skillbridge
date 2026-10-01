import type { TeamSize } from '../../api/types';
import { safeHttpUrl } from '../../lib/url';

/** Copy and formatting for the public company page and the brand fields of the Edit company profile modal. */

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'] as const;

const TEAM_SIZE_LABELS: Readonly<Record<Exclude<TeamSize, ''>, string>> = {
  '1-10': '1–10 employees',
  '11-50': '11–50 employees',
  '51-200': '51–200 employees',
  '201-1000': '201–1,000 employees',
  '1000+': '1,000+ employees',
};

export interface TeamSizeOption {
  readonly value: TeamSize;
  readonly label: string;
}

/** Options of the "Team size" select, "Not specified" ('') first. */
export const TEAM_SIZE_OPTIONS: readonly TeamSizeOption[] = [
  { value: '', label: 'Not specified' },
  ...(Object.entries(TEAM_SIZE_LABELS) as Array<[Exclude<TeamSize, ''>, string]>).map(([value, label]) => ({
    value,
    label,
  })),
];

/** True for one of the `TeamSize` values (e.g. a `<select>` value). */
export function isTeamSize(value: string): value is TeamSize {
  return TEAM_SIZE_OPTIONS.some((option) => option.value === value);
}

/** "1,000+ employees"; null when the size is not set. */
export function teamSizeLabel(size: TeamSize): string | null {
  return size === '' ? null : TEAM_SIZE_LABELS[size];
}

/** "stripe.com" for an http(s) URL; null for anything else (never render javascript:/data: links). */
export function websiteLabel(url: string): string | null {
  const href = safeHttpUrl(url);
  return href ? new URL(href).host.replace(/^www\./, '') : null;
}

/** "On SkillBridge since Mar 2025". */
export function memberSinceLabel(iso: string): string | null {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  return `On SkillBridge since ${MONTHS[date.getMonth()]} ${date.getFullYear()}`;
}

/** Caption of the "Projects completed" stat; undefined before the first review. */
export function ratingCaption(averageRating: number | null): string | undefined {
  return averageRating === null ? undefined : `★ ${averageRating.toFixed(1)} average rating given`;
}
