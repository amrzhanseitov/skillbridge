import { Router } from 'express';
import type { AppDeps } from '../../app.js';
import { sendData } from '../../lib/http.js';
import { parseInput } from '../../lib/validate.js';
import { currentUser } from '../../middleware/current-user.js';
import { userRateLimit } from '../../middleware/rate-limit.js';
import { requireAuth } from '../../middleware/session.js';
import type { AssistantReply } from '../../types/api.js';
import { AssistantChatSchema, askAssistant } from './assistant-service.js';

/** docs/api-contract.md, "Rate limits": keeps the free model quota for real questions. */
export const ASSISTANT_LIMIT = { windowMs: 10 * 60_000, limit: 20 } as const;

/** Mounted at /api/assistant (its own prefix): POST /chat for any signed-in user. */
export function createAssistantRouter({ config }: AppDeps): Router {
  const router = Router();
  const limit = userRateLimit(config, ASSISTANT_LIMIT);

  router.post('/chat', requireAuth(), limit, async (req, res) => {
    const { messages } = parseInput(AssistantChatSchema, req.body ?? {});
    const body: AssistantReply = { reply: await askAssistant(config.ai, currentUser(req), messages) };
    sendData(res, body);
  });

  return router;
}
