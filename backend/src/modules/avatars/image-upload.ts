import express, { type RequestHandler } from 'express';
import { validationError } from '../../lib/errors.js';
import type { ImageStorage } from './avatar-storage.js';
import { ACCEPTED_CONTENT_TYPES, detectImageType, type ImageType } from './image-type.js';

/** Profile photos and company logos: at most 2 MB (a bigger body is a 413 from the error handler). */
export const MAX_IMAGE_BYTES = 2 * 1024 * 1024;

export interface UploadedImage {
  readonly bytes: Buffer;
  readonly type: ImageType;
}

/**
 * Reads a raw PNG/JPEG/WebP request body. Any other Content-Type (e.g. image/svg+xml) is left unparsed, so
 * `uploadedImage` rejects it. Place it after the auth guard so anonymous uploads are never buffered.
 */
export function rawImageBody(): RequestHandler {
  return express.raw({ type: [...ACCEPTED_CONTENT_TYPES], limit: MAX_IMAGE_BYTES });
}

/** The uploaded image, identified by its magic bytes (never the declared type): 400 when empty, SVG or not an image. */
export function uploadedImage(body: unknown): UploadedImage {
  if (!Buffer.isBuffer(body) || body.length === 0) {
    throw validationError('Upload a PNG, JPEG or WebP image (max 2 MB)');
  }
  const type = detectImageType(body);
  if (!type) throw validationError('This file is not a PNG, JPEG or WebP image');
  return { bytes: body, type };
}

/**
 * Saves the image, then runs `attach(url)` (the database write). If that write fails the new file is deleted again,
 * so a failed request never leaves an orphan behind. Returns the new public URL and whatever `attach` returned.
 */
export async function saveAndAttach<T>(
  storage: ImageStorage,
  image: UploadedImage,
  attach: (url: string) => Promise<T>,
): Promise<{ readonly url: string; readonly attached: T }> {
  const url = await storage.save(image.bytes, image.type);
  try {
    return { url, attached: await attach(url) };
  } catch (err) {
    await storage.remove(url);
    throw err;
  }
}
