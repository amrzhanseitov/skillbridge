export type ImageType = 'png' | 'jpeg' | 'webp';

export const IMAGE_EXTENSION: Readonly<Record<ImageType, string>> = { png: 'png', jpeg: 'jpg', webp: 'webp' };

export const ACCEPTED_CONTENT_TYPES: readonly string[] = ['image/png', 'image/jpeg', 'image/webp'];

const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

function startsWith(buffer: Buffer, bytes: readonly number[], offset = 0): boolean {
  return buffer.length >= offset + bytes.length && bytes.every((byte, i) => buffer[offset + i] === byte);
}

/**
 * Identifies an image by its magic bytes (never trust the declared Content-Type).
 * SVG and anything else is rejected, because SVG can carry scripts.
 */
export function detectImageType(buffer: Buffer): ImageType | null {
  if (startsWith(buffer, PNG_SIGNATURE)) return 'png';
  if (startsWith(buffer, [0xff, 0xd8, 0xff])) return 'jpeg';
  if (buffer.length >= 12 && buffer.toString('ascii', 0, 4) === 'RIFF' && buffer.toString('ascii', 8, 12) === 'WEBP') {
    return 'webp';
  }
  return null;
}
