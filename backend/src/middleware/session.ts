import type { RequestHandler } from 'express';
import type { AuthService } from '../modules/auth/auth-service.js';
import { SESSION_COOKIE, hashSessionToken } from '../modules/auth/session-token.js';
import type { UserRole } from '../modules/auth/types.js';
import { forbidden, unauthorized } from '../lib/errors.js';

/** Attaches req.auth when the request carries a valid, unexpired session cookie. */
export function loadSession(auth: AuthService): RequestHandler {
  return async (req, _res, next) => {
    const token: unknown = req.cookies?.[SESSION_COOKIE];
    if (typeof token === 'string' && token.length > 0 && token.length < 200) {
      const user = await auth.userForToken(token);
      if (user) {
        req.auth = user;
        req.sessionTokenHash = hashSessionToken(token);
      }
    }
    next();
  };
}

/** Rejects anonymous requests, and requests from users whose role is not in `roles` (when given). */
export function requireAuth(...roles: UserRole[]): RequestHandler {
  return (req, _res, next) => {
    if (!req.auth) throw unauthorized();
    if (roles.length > 0 && !roles.includes(req.auth.role)) throw forbidden();
    next();
  };
}
