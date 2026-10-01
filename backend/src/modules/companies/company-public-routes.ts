import { Router } from 'express';
import type { AppDeps } from '../../app.js';
import { sendData } from '../../lib/http.js';
import { parseId } from '../../lib/ids.js';
import { COMPANY_NOT_FOUND, createCompanyPublicService } from './company-public-service.js';

/**
 * The public company page, mounted with `app.use('/api/companies', …)` after the guarded routers
 * (docs/api-contract.md, "Company brand and public page"): GET /:id → CompanyPublicProfile, no auth.
 * A malformed id is a 404, like an unknown one.
 */
export function createCompanyPublicRouter({ db }: AppDeps): Router {
  const router = Router();
  const companies = createCompanyPublicService(db);

  router.get('/:id', async (req, res) => {
    const companyId = parseId(req.params.id, COMPANY_NOT_FOUND);
    sendData(res, await companies.profile(companyId));
  });

  return router;
}
