/**
 * Client-side mirror of the image upload rules shared by profile photos and company logos:
 * PNG/JPEG/WebP (never SVG), 1 byte – 2 MB. The server re-checks the type by magic bytes.
 */

/** Largest accepted upload (profile photos and company logos). Kept here, not in api/, so it has no network deps. */
export const MAX_AVATAR_BYTES = 2 * 1024 * 1024;
export const AVATAR_TYPES = ['image/png', 'image/jpeg', 'image/webp'] as const;

/** Value for the file input's `accept` attribute. */
export function imageAccept(): string {
  return AVATAR_TYPES.join(',');
}

export function imageFileError(file: Pick<File, 'type' | 'size'>): string | undefined {
  if (!(AVATAR_TYPES as readonly string[]).includes(file.type)) return 'Choose a PNG, JPG or WebP image.';
  if (file.size === 0) return 'This file is empty. Choose another image.';
  if (file.size > MAX_AVATAR_BYTES) return 'This image is larger than 2 MB. Choose a smaller one.';
  return undefined;
}
