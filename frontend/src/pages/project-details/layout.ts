/** Figma details cards: white, 1px border, radius 12, no shadow. Card paddings subtract the 1px border. */
export const DETAILS_CARD = 'rounded-xl border border-line bg-white';

/** Figma details-container: padding 48/64/80, 32px gap between the columns (stacked under lg). */
export const DETAILS_LAYOUT = 'flex flex-col gap-6 pt-8 pb-16 sm:pt-12 sm:pb-20 lg:flex-row lg:items-start lg:gap-8';
/** v0.0.2: the same frame split in two, so a full-width banner (the invitation) can sit above the columns. */
export const DETAILS_PAGE = 'flex flex-col gap-6 pt-8 pb-16 sm:pt-12 sm:pb-20';
export const DETAILS_COLUMNS = 'flex flex-col gap-6 lg:flex-row lg:items-start lg:gap-8';
export const LEFT_COLUMN = 'flex min-w-0 flex-1 flex-col gap-6';
/** Figma right-col is a fixed 400px; slightly narrower between 1024 and 1280px so the left column keeps room. */
export const RIGHT_COLUMN = 'flex w-full flex-col gap-6 lg:w-[360px] lg:shrink-0 xl:w-[400px]';

/** "stripe.com" for an http(s) URL; null for anything else (never render javascript:/data: links). */
export function websiteLabel(url: string): string | null {
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
    return parsed.host.replace(/^www\./, '');
  } catch {
    return null;
  }
}
