import { randomUUID } from 'node:crypto';
import { mkdir, unlink, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { logger } from '../../lib/logger.js';
import { IMAGE_EXTENSION, type ImageType } from './image-type.js';

/** Sub-folders of UPLOADS_DIR, served at /uploads/<folder>/ (app.ts serves the whole directory statically). */
export type UploadFolder = 'avatars' | 'logos';

const SAFE_NAME = /^[0-9a-f-]{36}\.(png|jpg|webp)$/;

/** Every folder an upload can live in. */
export const UPLOAD_FOLDERS: readonly UploadFolder[] = ['avatars', 'logos'];

/**
 * The `<uuid>.<ext>` file name of an image this folder saved, or null for anything else: other folders, seeded
 * /images/… files, null, and any name that is not exactly `<uuid>.<ext>` (so a URL can never point outside the folder).
 */
export function uploadedFileName(publicUrl: string | null, folder: UploadFolder): string | null {
  const publicPrefix = `/uploads/${folder}/`;
  if (!publicUrl?.startsWith(publicPrefix)) return null;
  const fileName = publicUrl.slice(publicPrefix.length);
  return SAFE_NAME.test(fileName) ? fileName : null;
}

/** One folder of uploaded images. */
export interface ImageStorage {
  /** Writes the image under a random name and returns its public URL (/uploads/<folder>/<uuid>.<ext>). */
  save(image: Buffer, type: ImageType): Promise<string>;
  /**
   * Deletes a file this folder saved. Anything else is ignored: other folders, seeded /images/… files, null, and any
   * name that is not exactly `<uuid>.<ext>` (so a stored URL can never point the delete outside the folder).
   */
  remove(publicUrl: string | null): Promise<void>;
}

/** Every uploaded image: profile photos in uploads/avatars/, company logos in uploads/logos/. */
export interface UploadStorage {
  readonly avatars: ImageStorage;
  readonly logos: ImageStorage;
}

export function createImageStorage(uploadsDir: string, folder: UploadFolder): ImageStorage {
  const directory = path.join(uploadsDir, folder);
  const publicPrefix = `/uploads/${folder}/`;

  return {
    async save(image, type) {
      await mkdir(directory, { recursive: true });
      const fileName = `${randomUUID()}.${IMAGE_EXTENSION[type]}`;
      await writeFile(path.join(directory, fileName), image, { flag: 'wx' });
      return `${publicPrefix}${fileName}`;
    },
    async remove(publicUrl) {
      const fileName = uploadedFileName(publicUrl, folder);
      if (!fileName) return;
      await unlink(path.join(directory, fileName)).catch((err: unknown) => {
        logger.warn({ err, folder, fileName }, 'could not delete an old uploaded image');
      });
    },
  };
}

/** The storage behind the avatars router (profile photos and company logos); app.ts builds it once. */
export function createAvatarStorage(uploadsDir: string): UploadStorage {
  return {
    avatars: createImageStorage(uploadsDir, 'avatars'),
    logos: createImageStorage(uploadsDir, 'logos'),
  };
}
