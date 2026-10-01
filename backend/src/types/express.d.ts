import type { AuthUser } from '../modules/auth/types.js';

declare global {
  namespace Express {
    interface Request {
      /** Set by the session middleware when a valid session cookie is present. */
      auth?: AuthUser;
      /** Hash of the current session token, used for logout. */
      sessionTokenHash?: string;
    }
  }
}

export {};
