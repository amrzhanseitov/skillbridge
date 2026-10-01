import type { Request } from 'express';
import { forbidden, unauthorized } from '../lib/errors.js';
import type { AuthUser } from '../modules/auth/types.js';

/** The signed-in user; use after `requireAuth(...)` (throws 401 defensively if the session is missing). */
export function currentUser(req: Request): AuthUser {
  if (!req.auth) throw unauthorized();
  return req.auth;
}

/** The company owned by a signed-in company user. */
export function companyIdOf(user: AuthUser): string {
  if (!user.company) throw forbidden('Your account is not linked to a company');
  return user.company.id;
}
