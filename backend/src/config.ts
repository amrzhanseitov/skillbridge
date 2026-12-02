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

const BooleanFlag = z
  .enum(['true', 'false'])
  .default('false')
  .transform((value) => value === 'true');

const EnvSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(4000),
  DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),
  DATABASE_POOL_MAX: z.coerce.number().int().min(1).max(100).default(10),
  CLIENT_ORIGIN: z.string().min(1).optional(),
  SESSION_TTL_DAYS: z.coerce.number().int().positive().default(30),
  UPLOADS_STORAGE: z.enum(['disk', 'database']).default('disk'),
  UPLOADS_DIR: z.string().min(1).optional(),
  WEB_DIST_DIR: z.string().min(1).optional(),
  TRUST_PROXY: TrustProxySchema,
  COOKIE_SECURE: BooleanFlag,
  SEED_DEMO_DATA: BooleanFlag,
  AI_API_KEY: z.string().trim().optional(),
  AI_BASE_URL: z.url().default('https://openrouter.ai/api/v1'),
  AI_MODEL: z.string().trim().min(1).default('google/gemma-4-31b-it:free'),
});

const LOCAL_CLIENT_ORIGIN = 'http://localhost:5173';

/** Any OpenAI-compatible chat API (OpenRouter, Groq, Gemini, DeepSeek...): `${baseUrl}/chat/completions`. */
export interface AiConfig {
  readonly apiKey: string;
  readonly baseUrl: string;
  readonly model: string;
}

/** Where uploaded images live: files in UPLOADS_DIR, or rows in the database (hosts with a read-only disk). */
export type UploadsStorage = 'disk' | 'database';

function isVercel(env: NodeJS.ProcessEnv): boolean {
  return env.VERCEL === '1';
}

/**
 * Vercel serves only over HTTPS behind one proxy, its disk is read-only and it runs many small instances, so there
 * the defaults change.
 * Anything set explicitly in the environment still wins.
 */
function platformDefaults(env: NodeJS.ProcessEnv): NodeJS.ProcessEnv {
  if (!isVercel(env)) return {};
  return {
    NODE_ENV: 'production',
    COOKIE_SECURE: 'true',
    TRUST_PROXY: '1',
    UPLOADS_STORAGE: 'database',
    // Every function instance has its own pool; keep the total under the database's connection limit.
    DATABASE_POOL_MAX: '3',
  };
}

/** The production, branch and per-deployment URLs Vercel exposes, so same-origin requests pass the Origin check. */
function vercelOrigins(env: NodeJS.ProcessEnv): string[] {
  if (!isVercel(env)) return [];
  return [env.VERCEL_PROJECT_PRODUCTION_URL, env.VERCEL_BRANCH_URL, env.VERCEL_URL]
    .map((host) => host?.trim() ?? '')
    .filter(Boolean)
    .map((host) => `https://${host}`);
}

function clientOriginsOf(clientOrigin: string | undefined, env: NodeJS.ProcessEnv): readonly string[] {
  const configured = (clientOrigin ?? (isVercel(env) ? '' : LOCAL_CLIENT_ORIGIN))
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
  return Object.freeze([...new Set([...configured, ...vercelOrigins(env)])]);
}

export interface AppConfig {
  readonly env: 'development' | 'test' | 'production';
  readonly port: number;
  readonly databaseUrl: string;
  /** Connections per process (DATABASE_POOL_MAX); keep it small for serverless functions. */
  readonly databasePoolMax: number;
  /** Browser origins allowed to call state-changing endpoints (CLIENT_ORIGIN, comma-separated, plus Vercel's URLs). */
  readonly clientOrigins: readonly string[];
  readonly sessionTtlDays: number;
  readonly cookieSecure: boolean;
  /** Where uploaded avatars and logos are kept (UPLOADS_STORAGE); either way they are served at /uploads. */
  readonly uploadsStorage: UploadsStorage;
  /** The directory for UPLOADS_STORAGE=disk. */
  readonly uploadsDir: string;
  /** Built frontend (frontend/dist) to serve from the API in single-server mode; null = API only. */
  readonly webDistDir: string | null;
  readonly trustProxy: TrustProxy;
  /** SEED_DEMO_DATA=true: `db:setup` may seed the shared-password demo accounts even in production (a public demo). */
  readonly seedDemoData: boolean;
  /** The model behind the AI assistant (AI_API_KEY, AI_BASE_URL, AI_MODEL); null without a key, then it answers 503. */
  readonly ai: AiConfig | null;
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): AppConfig {
  const parsed = EnvSchema.safeParse({ ...platformDefaults(env), ...env });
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
    databasePoolMax: values.DATABASE_POOL_MAX,
    clientOrigins: clientOriginsOf(values.CLIENT_ORIGIN, env),
    sessionTtlDays: values.SESSION_TTL_DAYS,
    cookieSecure: values.COOKIE_SECURE,
    uploadsStorage: values.UPLOADS_STORAGE,
    uploadsDir: path.resolve(values.UPLOADS_DIR ?? DEFAULT_UPLOADS_DIR),
    webDistDir: values.WEB_DIST_DIR ? path.resolve(values.WEB_DIST_DIR) : null,
    trustProxy: values.TRUST_PROXY,
    seedDemoData: values.SEED_DEMO_DATA,
    ai: values.AI_API_KEY
      ? { apiKey: values.AI_API_KEY, baseUrl: values.AI_BASE_URL.replace(/\/+$/, ''), model: values.AI_MODEL }
      : null,
  });
}
