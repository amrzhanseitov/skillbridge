import { createHash, randomBytes } from 'node:crypto';
import type { CookieOptions } from 'express';
import type { AppConfig } from '../../config.js';

export const SESSION_COOKIE = 'sb_session';
const DAY_MS = 24 * 60 * 60 * 1000;

export function generateSessionToken(): string {
  return randomBytes(32).toString('base64url');
}

/** Only the hash is stored, so a leaked sessions table cannot be replayed. */
export function hashSessionToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

export function sessionExpiry(config: AppConfig, now = new Date()): Date {
  return new Date(now.getTime() + config.sessionTtlDays * DAY_MS);
}

export function sessionCookieOptions(config: AppConfig): CookieOptions {
  return {
    httpOnly: true,
    sameSite: 'lax',
    secure: config.cookieSecure,
    path: '/',
    maxAge: config.sessionTtlDays * DAY_MS,
  };
}
