import { randomUUID } from 'node:crypto';
import { Router } from 'express';
import type { Queryable } from '../../db/pool.js';
import { logger } from '../../lib/logger.js';
import {
  type ImageStorage,
  UPLOAD_FOLDERS,
  type UploadFolder,
  type UploadStorage,
  uploadedFileName,
} from './avatar-storage.js';
import { IMAGE_EXTENSION, type ImageType } from './image-type.js';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

const CONTENT_TYPE: Readonly<Record<ImageType, string>> = { png: 'image/png', jpeg: 'image/jpeg', webp: 'image/webp' };

/**
 * File names are random and never reused, so an image never changes: browsers keep it a week (as with files on disk).
 * The shared CDN copy lives only an hour, so a deleted or replaced photo stops being served soon after.
 */
const IMMUTABLE = 'public, max-age=604800, s-maxage=3600, immutable';

interface StoredImageRef {
  readonly id: string;
  readonly extension: string;
}

/** The row id and extension behind one of our `/uploads/<folder>/<uuid>.<ext>` URLs, or null. */
function storedImageRef(publicUrl: string | null, folder: UploadFolder): StoredImageRef | null {
  const fileName = uploadedFileName(publicUrl, folder);
  if (!fileName) return null;
  const [id = '', extension = ''] = fileName.split('.');
  return UUID.test(id) ? { id, extension } : null;
}

/** One folder of uploaded images stored as rows of uploaded_images (UPLOADS_STORAGE=database). */
export function createDbImageStorage(db: Queryable, folder: UploadFolder): ImageStorage {
  return {
    async save(image, type) {
      const id = randomUUID();
      await db.query('INSERT INTO uploaded_images (id, folder, image_type, bytes) VALUES ($1, $2, $3, $4)', [
        id,
        folder,
        type,
        image,
      ]);
      return `/uploads/${folder}/${id}.${IMAGE_EXTENSION[type]}`;
    },
    async remove(publicUrl) {
      const ref = storedImageRef(publicUrl, folder);
      if (!ref) return;
      await db.query('DELETE FROM uploaded_images WHERE id = $1 AND folder = $2', [ref.id, folder]).catch((err: unknown) => {
        logger.warn({ err, folder, id: ref.id }, 'could not delete an old uploaded image');
      });
    },
  };
}

export function createDbUploadStorage(db: Queryable): UploadStorage {
  return { avatars: createDbImageStorage(db, 'avatars'), logos: createDbImageStorage(db, 'logos') };
}

/** GET /uploads/<folder>/<uuid>.<ext> from the database; anything unknown or malformed falls through to the 404. */
export function createDbUploadsRouter(db: Queryable): Router {
  const router = Router();
  router.get('/:folder/:file', async (req, res, next) => {
    const folder = UPLOAD_FOLDERS.find((known) => known === req.params.folder);
    const ref = folder ? storedImageRef(`/uploads/${folder}/${req.params.file}`, folder) : null;
    if (!folder || !ref) return next();

    const { rows } = await db.query<{ image_type: ImageType; bytes: Buffer }>(
      'SELECT image_type, bytes FROM uploaded_images WHERE id = $1 AND folder = $2',
      [ref.id, folder],
    );
    const image = rows[0];
    if (!image || IMAGE_EXTENSION[image.image_type] !== ref.extension) return next();

    res.setHeader('Content-Type', CONTENT_TYPE[image.image_type]);
    res.setHeader('Cache-Control', IMMUTABLE);
    res.end(image.bytes);
  });
  return router;
}
