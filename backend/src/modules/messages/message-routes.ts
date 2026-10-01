import { type Request, Router } from 'express';
import type { AppDeps } from '../../app.js';
import { sendData } from '../../lib/http.js';
import { parseId } from '../../lib/ids.js';
import { parseInput } from '../../lib/validate.js';
import { currentUser } from '../../middleware/current-user.js';
import { userRateLimit } from '../../middleware/rate-limit.js';
import { requireAuth } from '../../middleware/session.js';
import { APPLICATION_NOT_FOUND } from '../applications/application-workflow.js';
import { MESSAGE_NOT_FOUND } from './message-rules.js';
import { ReportMessageSchema, SendMessageSchema, ThreadQuerySchema } from './message-schemas.js';
import { createMessageService } from './message-service.js';

const MINUTE = 60_000;
/** docs/api-contract.md, "Rate limits": per user, one budget per route. */
export const SEND_MESSAGE_LIMIT = { windowMs: 10 * MINUTE, limit: 30 } as const;
export const REPORT_MESSAGE_LIMIT = { windowMs: 60 * MINUTE, limit: 10 } as const;

function applicationIdOf(req: Request): string {
  return parseId(req.params.id, APPLICATION_NOT_FOUND);
}

/**
 * Conversations per application, mounted with `app.use('/api', …)` (docs/api-contract.md, "Messages"):
 * GET /messages/threads, GET and POST /applications/:id/messages, POST /applications/:id/messages/read,
 * POST /messages/:id/report. Mounted at /api: declare full sub-paths and guard each route individually,
 * never `router.use(...)`.
 */
export function createMessageRouter({ config, db }: AppDeps): Router {
  const router = Router();
  const messages = createMessageService(db);
  // Built once so every request shares the same budget.
  const sendLimit = userRateLimit(config, SEND_MESSAGE_LIMIT);
  const reportLimit = userRateLimit(config, REPORT_MESSAGE_LIMIT);

  router.get('/messages/threads', requireAuth(), async (req, res) => {
    sendData(res, await messages.listThreads(currentUser(req)));
  });

  router.get('/applications/:id/messages', requireAuth(), async (req, res) => {
    const applicationId = applicationIdOf(req);
    const query = parseInput(ThreadQuerySchema, req.query);
    sendData(res, await messages.getThread(currentUser(req), applicationId, query));
  });

  router.post('/applications/:id/messages', requireAuth(), sendLimit, async (req, res) => {
    const applicationId = applicationIdOf(req);
    const input = parseInput(SendMessageSchema, req.body ?? {});
    const message = await messages.send(currentUser(req), applicationId, input);
    sendData(res, { message }, 201);
  });

  router.post('/applications/:id/messages/read', requireAuth(), async (req, res) => {
    await messages.markRead(currentUser(req), applicationIdOf(req));
    sendData(res, { ok: true });
  });

  router.post('/messages/:id/report', requireAuth(), reportLimit, async (req, res) => {
    const messageId = parseId(req.params.id, MESSAGE_NOT_FOUND);
    const input = parseInput(ReportMessageSchema, req.body ?? {});
    await messages.report(currentUser(req), messageId, input);
    sendData(res, { ok: true });
  });

  return router;
}
