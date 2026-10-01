import type { Router } from 'express';
import type { Queryable } from '../../db/pool.js';
import { notFound } from '../../lib/errors.js';
import { sendData } from '../../lib/http.js';
import { companyIdOf, currentUser } from '../../middleware/current-user.js';
import { requireAuth } from '../../middleware/session.js';
import { COMPANY_NOT_FOUND } from '../companies/company-public-service.js';
import type { ImageStorage } from './avatar-storage.js';
import { rawImageBody, saveAndAttach, uploadedImage } from './image-upload.js';
import { createLogoRepository, type LogoSwap } from './logo-repository.js';

/**
 * POST/DELETE /api/company/logo (company accounts), added to the avatars router: the same rules as the profile photo
 * (raw PNG/JPEG/WebP, max 2 MB, magic bytes, never SVG). Files live in uploads/logos/; the replaced file is deleted
 * only when it is one of ours, so seeded /images/logos/* files are never touched.
 */
export function addLogoRoutes(router: Router, db: Queryable, logos: ImageStorage): void {
  const repository = createLogoRepository(db);
  const companyOnly = requireAuth('company');

  const swapOrThrow = async (companyId: string, logoUrl: string | null): Promise<LogoSwap> => {
    const swapped = await repository.swap(companyId, logoUrl);
    if (!swapped) throw notFound(COMPANY_NOT_FOUND);
    return swapped;
  };

  router.post('/company/logo', companyOnly, rawImageBody(), async (req, res) => {
    const companyId = companyIdOf(currentUser(req));
    const image = uploadedImage(req.body);
    const { url, attached } = await saveAndAttach(logos, image, (logoUrl) => swapOrThrow(companyId, logoUrl));
    await logos.remove(attached.previous);
    sendData(res, { logoUrl: url });
  });

  router.delete('/company/logo', companyOnly, async (req, res) => {
    const { previous } = await swapOrThrow(companyIdOf(currentUser(req)), null);
    await logos.remove(previous);
    sendData(res, { logoUrl: null });
  });
}
