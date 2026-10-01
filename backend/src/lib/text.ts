/** Escapes LIKE/ILIKE wildcards so user input is matched literally (backslash is the default escape). */
export function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, (char) => `\\${char}`);
}

/** True when two entries are equal ignoring letter case ("React" vs "react"). */
export function hasCaseInsensitiveDuplicates(values: readonly string[]): boolean {
  return new Set(values.map((value) => value.toLowerCase())).size !== values.length;
}

/** Keeps the first spelling of every value, comparing case-insensitively. */
export function uniqueCaseInsensitive(values: readonly string[]): string[] {
  const seen = new Set<string>();
  return values.filter((value) => {
    const key = value.toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

/** Absolute http(s) URL with a host; rejects javascript:, ftp:, relative paths and the like. */
export function isHttpUrl(value: string): boolean {
  if (!URL.canParse(value)) return false;
  const url = new URL(value);
  return (url.protocol === 'http:' || url.protocol === 'https:') && url.hostname.length > 0;
}

export function roundTo(value: number, decimals: number): number {
  const factor = 10 ** decimals;
  return Math.round((value + Number.EPSILON) * factor) / factor;
}

const ELLIPSIS = '…';

/**
 * Collapses whitespace and cuts to at most `max` characters (code points, so emoji are never split), ending a cut
 * with an ellipsis. For previews and excerpts, e.g. message previews (140) or review excerpts (160).
 */
export function truncateText(value: string, max: number): string {
  const chars = Array.from(value.trim().replace(/\s+/g, ' '));
  if (chars.length <= max) return chars.join('');
  return `${chars.slice(0, Math.max(0, max - 1)).join('').trimEnd()}${ELLIPSIS}`;
}

/** The first word of a full name ("Amir Zhanseitov" → "Amir"). */
export function firstName(fullName: string): string {
  return fullName.trim().split(/\s+/)[0] ?? '';
}
