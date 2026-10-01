import { Router } from 'express';
import type { Db } from '../../db/pool.js';
import { sendData } from '../../lib/http.js';
import { currentUser } from '../../middleware/current-user.js';
import { requireAuth } from '../../middleware/session.js';
import { createAvatarRepository } from './avatar-repository.js';
import type { UploadStorage } from './avatar-storage.js';
import { MAX_IMAGE_BYTES, rawImageBody, saveAndAttach, uploadedImage } from './image-upload.js';
import { addLogoRoutes } from './logo-routes.js';

export const MAX_AVATAR_BYTES = MAX_IMAGE_BYTES;

/**
 * Image uploads, mounted at /api before the domain routers. Every route carries its own guard (no `router.use`).
 * - POST/DELETE /api/me/avatar (any signed-in user): the body of POST is the raw image (image/png|jpeg|webp).
 * - POST/DELETE /api/company/logo (company accounts): see `logo-routes.ts`.
 */
export function createAvatarRouter(db: Db, storage: UploadStorage): Router {
  const router = Router();
  const avatars = createAvatarRepository(db);

  router.post('/me/avatar', requireAuth(), rawImageBody(), async (req, res) => {
    const user = currentUser(req);
    const image = uploadedImage(req.body);
    const previous = await avatars.find(user.id, user.role);
    const { url } = await saveAndAttach(storage.avatars, image, (avatarUrl) => avatars.set(user.id, user.role, avatarUrl));
    await storage.avatars.remove(previous);
    sendData(res, { avatarUrl: url });
  });

  router.delete('/me/avatar', requireAuth(), async (req, res) => {
    const user = currentUser(req);
    const previous = await avatars.find(user.id, user.role);
    await avatars.set(user.id, user.role, null);
    await storage.avatars.remove(previous);
    sendData(res, { avatarUrl: null });
  });

  addLogoRoutes(router, db, storage.logos);
  return router;
}
