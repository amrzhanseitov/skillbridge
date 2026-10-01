import { createHash } from 'node:crypto';

/**
 * Deterministic UUID (RFC 9562 version-8 layout) derived from a stable key such as
 * "project:stripe-checkout", so re-seeding produces identical ids and bookmarked URLs keep working.
 */
export function seedId(key: string): string {
  const hex = createHash('sha256').update(`skillbridge-seed:${key}`).digest('hex');
  const variant = ((Number.parseInt(hex.charAt(16), 16) & 0x3) | 0x8).toString(16);
  return [hex.slice(0, 8), hex.slice(8, 12), `8${hex.slice(13, 16)}`, `${variant}${hex.slice(17, 20)}`, hex.slice(20, 32)].join(
    '-',
  );
}

export const userId = (key: string): string => seedId(`user:${key}`);
export const companyId = (key: string): string => seedId(`company:${key}`);
export const projectId = (key: string): string => seedId(`project:${key}`);
export const applicationId = (key: string): string => seedId(`application:${key}`);

/** Deterministic 12-character upper-case hex certificate code for a seeded review (stable /verify links). */
export const certificateCode = (applicationKey: string): string =>
  seedId(`certificate:${applicationKey}`).replaceAll('-', '').slice(0, 12).toUpperCase();
