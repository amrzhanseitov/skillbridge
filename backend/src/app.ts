import cookieParser from 'cookie-parser';
import express, { type Express } from 'express';
import helmet from 'helmet';
import type { AppConfig } from './config.js';
import type { Db } from './db/pool.js';
import { sendData, sendError } from './lib/http.js';
import { errorHandler } from './middleware/error-handler.js';
import { originCheck } from './middleware/origin-check.js';
import { apiRateLimit } from './middleware/rate-limit.js';
import { loadSession } from './middleware/session.js';
import { createAuthRouter } from './modules/auth/auth-routes.js';
import { createAuthService } from './modules/auth/auth-service.js';
import { createAvatarRouter } from './modules/avatars/avatar-routes.js';
import { createAvatarStorage } from './modules/avatars/avatar-storage.js';
import { mountDomainRoutes } from './routes.js';
import { mountSpa } from './web/spa.js';

export interface AppDeps {
  readonly config: AppConfig;
  readonly db: Db;
}

export function createApp({ config, db }: AppDeps): Express {
  const app = express();
  const auth = createAuthService(db, config);

  app.disable('x-powered-by');
  // Behind a reverse proxy set TRUST_PROXY=1 so rate limiting sees the real client IP.
  app.set('trust proxy', config.trustProxy);
  app.use(
    helmet({
      // Only ask browsers to upgrade to HTTPS when the app is actually served over HTTPS.
      contentSecurityPolicy: { directives: { upgradeInsecureRequests: config.cookieSecure ? [] : null } },
    }),
  );
  app.use(express.json({ limit: '100kb' }));
  app.use(cookieParser());

  app.use('/api', originCheck(config.clientOrigins));
  // The session loads first so the global limiter counts signed-in users per account, not per (shared) IP.
  app.use('/api', loadSession(auth));
  app.use('/api', apiRateLimit(config));

  app.get('/api/health', (_req, res) => sendData(res, { status: 'ok' }));
  app.use('/api/auth', createAuthRouter(auth, config));
  app.use('/api', createAvatarRouter(db, createAvatarStorage(config.uploadsDir)));
  mountDomainRoutes(app, { config, db });

  // Uploaded avatars: plain static files, no directory listings, 404 for anything missing.
  app.use('/uploads', express.static(config.uploadsDir, { index: false, dotfiles: 'deny', maxAge: '7d' }));
  app.use('/uploads', (_req, res) => {
    res.status(404).end();
  });

  app.use('/api', (_req, res) => sendError(res, 404, 'NOT_FOUND', 'Route not found'));
  if (config.webDistDir) mountSpa(app, config.webDistDir);
  app.use(errorHandler);
  return app;
}
