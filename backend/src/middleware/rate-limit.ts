import type { Request, RequestHandler } from 'express';
import { ipKeyGenerator, rateLimit } from 'express-rate-limit';
import type { AppConfig } from '../config.js';
import { sendError } from '../lib/http.js';
import { logger } from '../lib/logger.js';

const FIFTEEN_MINUTES = 15 * 60 * 1000;

/** A fixed window: at most `limit` requests per `windowMs` per client. */
export interface RateWindow {
  readonly windowMs: number;
  readonly limit: number;
}

type KeyGenerator = (req: Request) => string;

/**
 * The client of a request: the signed-in user's id (needs `loadSession` to run first), else the IP. IPv6 addresses
 * are grouped into their /56 network by `ipKeyGenerator`, which express-rate-limit v8 requires for IP-based keys.
 */
export function rateLimitKey(req: Request): string {
  return req.auth ? `user:${req.auth.id}` : ipKeyGenerator(req.ip ?? '');
}

/** express-rate-limit reports misconfigurations through this logger instead of the console. */
const limiterLogger = {
  error: (err: unknown) => logger.error({ err }, 'rate limiter misconfigured'),
  warn: (err: unknown) => logger.warn({ err }, 'rate limiter warning'),
};

function limiter(config: AppConfig, { windowMs, limit }: RateWindow, keyGenerator?: KeyGenerator): RequestHandler {
  return rateLimit({
    windowMs,
    limit,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    skip: () => config.env === 'test',
    ...(keyGenerator ? { keyGenerator } : {}),
    logger: limiterLogger,
    handler: (_req, res) => {
      sendError(res, 429, 'RATE_LIMITED', 'Too many requests, please try again in a few minutes');
    },
  });
}

// In development every request arrives from the Vite proxy (one loopback IP), so the per-IP
// limits are relaxed there; production keeps the strict brute-force protection.
const AUTH_LIMIT = { production: 30, development: 1000, test: 1000 } as const;
const API_LIMIT = { production: 3000, development: 20000, test: 20000 } as const;

/** Brute-force protection for credential endpoints (always per IP). */
export const authRateLimit = (config: AppConfig) =>
  limiter(config, { windowMs: FIFTEEN_MINUTES, limit: AUTH_LIMIT[config.env] });

/** Generous ceiling for the whole API: per user when signed in (mount after `loadSession`), else per IP. */
export const apiRateLimit = (config: AppConfig) =>
  limiter(config, { windowMs: FIFTEEN_MINUTES, limit: API_LIMIT[config.env] }, rateLimitKey);

/**
 * Per-user limit for one route (or a group sharing one instance), e.g. `userRateLimit(config, { windowMs:
 * 10 * 60_000, limit: 30 })` on sending messages. Keyed like `apiRateLimit`; skipped in tests. Create it once
 * when the router is built, never inside a request handler.
 */
export function userRateLimit(config: AppConfig, window: RateWindow): RequestHandler {
  return limiter(config, window, rateLimitKey);
}
