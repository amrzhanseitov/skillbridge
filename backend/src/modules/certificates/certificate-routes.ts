import { Router } from 'express';
import type { AppDeps } from '../../app.js';
import { notFound } from '../../lib/errors.js';
import { sendData } from '../../lib/http.js';
import { CERTIFICATE_NOT_FOUND, parseCertificateCode } from './certificate-code.js';
import { findCertificate } from './certificate-repository.js';

/**
 * Public certificates, mounted with `app.use('/api/certificates', …)` after the guarded routers
 * (docs/api-contract.md, "Certificates"): GET /:code → Certificate, no auth.
 */
export function createCertificateRouter({ db }: AppDeps): Router {
  const router = Router();

  router.get('/:code', async (req, res) => {
    const code = parseCertificateCode(req.params.code);
    const certificate = await findCertificate(db, code);
    if (!certificate) throw notFound(CERTIFICATE_NOT_FOUND);
    sendData(res, certificate);
  });

  return router;
}
