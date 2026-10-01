import { Router } from 'express';
import type { AppConfig } from '../../config.js';
import { unauthorized } from '../../lib/errors.js';
import { sendData } from '../../lib/http.js';
import { parseInput } from '../../lib/validate.js';
import { authRateLimit } from '../../middleware/rate-limit.js';
import { LoginSchema, RegisterSchema } from './auth-schemas.js';
import type { AuthService } from './auth-service.js';
import { SESSION_COOKIE, sessionCookieOptions } from './session-token.js';

export function createAuthRouter(auth: AuthService, config: AppConfig): Router {
  const router = Router();
  const cookieOptions = sessionCookieOptions(config);
  const limiter = authRateLimit(config);

  router.post('/register', limiter, async (req, res) => {
    const input = parseInput(RegisterSchema, req.body);
    const { user, token } = await auth.register(input);
    res.cookie(SESSION_COOKIE, token, cookieOptions);
    sendData(res, { user }, 201);
  });

  router.post('/login', limiter, async (req, res) => {
    const input = parseInput(LoginSchema, req.body);
    const { user, token } = await auth.login(input);
    res.cookie(SESSION_COOKIE, token, cookieOptions);
    sendData(res, { user });
  });

  router.post('/logout', async (req, res) => {
    if (req.sessionTokenHash) await auth.logout(req.sessionTokenHash);
    const { maxAge: _maxAge, ...clearOptions } = cookieOptions;
    res.clearCookie(SESSION_COOKIE, clearOptions);
    sendData(res, { ok: true });
  });

  router.get('/me', (req, res) => {
    if (!req.auth) throw unauthorized();
    sendData(res, { user: req.auth });
  });

  return router;
}
