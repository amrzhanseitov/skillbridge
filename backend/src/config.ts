import 'dotenv/config';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';

/** backend/uploads, resolved from this file so it works from any working directory. */
const DEFAULT_UPLOADS_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'uploads');

/** Express "trust proxy": false (direct), a hop count ("1" behind one reverse proxy) or a named range. */
export type TrustProxy = false | number | 'loopback' | 'linklocal' | 'uniquelocal';

const TrustProxySchema = z
  .string()
  .trim()
  .optional()
  .transform((value, ctx): TrustProxy => {
    if (!value || value === 'false' || value === '0') return false;
    if (/^\d+$/.test(value)) return Number(value);
    if (value === 'loopback' || value === 'linklocal' || value === 'uniquelocal') return value;
    ctx.addIssue({
      code: 'custom',
      message: 'use false, a hop count such as 1, or loopback/linklocal/uniquelocal (never true: clients could spoof their IP)',
    });
    return z.NEVER;
  });

const EnvSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(4000),
  DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),
  CLIENT_ORIGIN: z.string().min(1).default('http://localhost:5173'),
  SESSION_TTL_DAYS: z.coerce.number().int().positive().default(30),
  UPLOADS_DIR: z.string().min(1).optional(),
  WEB_DIST_DIR: z.string().min(1).optional(),
  TRUST_PROXY: TrustProxySchema,
  COOKIE_SECURE: z
    .enum(['true', 'false'])
    .default('false')
    .transform((value) => value === 'true'),
});

export interface AppConfig {
  readonly env: 'development' | 'test' | 'production';
  readonly port: number;
  readonly databaseUrl: string;
  /** Browser origins allowed to call state-changing endpoints (CLIENT_ORIGIN, comma-separated). */
  readonly clientOrigins: readonly string[];
  readonly sessionTtlDays: number;
  readonly cookieSecure: boolean;
  /** Where uploaded avatars are stored; served at /uploads. */
  readonly uploadsDir: string;
  /** Built frontend (frontend/dist) to serve from the API in single-server mode; null = API only. */
  readonly webDistDir: string | null;
  readonly trustProxy: TrustProxy;
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): AppConfig {
  const parsed = EnvSchema.safeParse(env);
  if (!parsed.success) {
    const issues = parsed.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`);
    throw new Error(`Invalid environment configuration:\n${issues.join('\n')}`);
  }
  const values = parsed.data;
  if (values.NODE_ENV === 'production' && !values.COOKIE_SECURE) {
    throw new Error('Invalid environment configuration:\nCOOKIE_SECURE must be true in production (the session cookie needs Secure over HTTPS)');
  }
  return Object.freeze({
    env: values.NODE_ENV,
    port: values.PORT,
    databaseUrl: values.DATABASE_URL,
    clientOrigins: Object.freeze(
      values.CLIENT_ORIGIN.split(',')
        .map((origin) => origin.trim())
        .filter(Boolean),
    ),
    sessionTtlDays: values.SESSION_TTL_DAYS,
    cookieSecure: values.COOKIE_SECURE,
    uploadsDir: path.resolve(values.UPLOADS_DIR ?? DEFAULT_UPLOADS_DIR),
    webDistDir: values.WEB_DIST_DIR ? path.resolve(values.WEB_DIST_DIR) : null,
    trustProxy: values.TRUST_PROXY,
  });
}
