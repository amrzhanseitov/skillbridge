import type { RequestHandler } from 'express';
import { AppError } from '../lib/errors.js';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

/**
 * CSRF defence in depth (the session cookie is already SameSite=Lax): state-changing requests
 * from a browser must come from an allowed origin.
 */
export function originCheck(allowedOrigins: readonly string[]): RequestHandler {
  const allowed = new Set(allowedOrigins);
  return (req, _res, next) => {
    if (SAFE_METHODS.has(req.method)) return next();
    const origin = req.get('origin');
    const fetchSite = req.get('sec-fetch-site');
    if ((origin && !allowed.has(origin)) || fetchSite === 'cross-site') {
      throw new AppError(403, 'BAD_ORIGIN', 'Request origin is not allowed');
    }
    next();
  };
}
