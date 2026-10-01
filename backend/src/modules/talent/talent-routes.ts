import { Router } from 'express';
import type { AppDeps } from '../../app.js';
import { sendData } from '../../lib/http.js';
import { parseId } from '../../lib/ids.js';
import { parseInput } from '../../lib/validate.js';
import { currentUser } from '../../middleware/current-user.js';
import { userRateLimit } from '../../middleware/rate-limit.js';
import { requireAuth } from '../../middleware/session.js';
import { STUDENT_NOT_FOUND } from '../students/student-service.js';
import { createShortlistService } from './shortlist-service.js';
import { createTalentService } from './talent-service.js';
import { ShortlistInputSchema, ShortlistQuerySchema, TalentQuerySchema } from './talent-schemas.js';

const FIFTEEN_MINUTES = 15 * 60 * 1000;
/** One budget shared by every Talent and shortlist route (docs/api-contract.md, "Rate limits"). */
const TALENT_BUDGET = { windowMs: FIFTEEN_MINUTES, limit: 120 } as const;

/**
 * Talent search and shortlist, mounted with `app.use('/api/company', …)` (docs/api-contract.md, "Talent and
 * shortlist"): GET /talent, GET /talent/filters, GET /shortlist, GET /shortlist/marks, PUT and DELETE
 * /shortlist/:studentId. Every route: `requireAuth('company')` plus one shared
 * `userRateLimit(config, { windowMs: 15 min, limit: 120 })`. Declare routes only, never `router.use(...)`.
 */
export function createTalentRouter({ config, db }: AppDeps): Router {
  const router = Router();
  const guard = [requireAuth('company'), userRateLimit(config, TALENT_BUDGET)];
  const talent = createTalentService(db, config.env);
  const shortlist = createShortlistService(db);

  router.get('/talent', ...guard, async (req, res) => {
    const query = parseInput(TalentQuerySchema, req.query);
    const page = await talent.search(currentUser(req), query);
    sendData(res, page.items, 200, page.meta);
  });

  router.get('/talent/filters', ...guard, async (req, res) => {
    sendData(res, await talent.filters(currentUser(req)));
  });

  router.get('/shortlist', ...guard, async (req, res) => {
    const filter = parseInput(ShortlistQuerySchema, req.query);
    sendData(res, await shortlist.list(currentUser(req), filter));
  });

  router.get('/shortlist/marks', ...guard, async (req, res) => {
    sendData(res, await shortlist.marks(currentUser(req)));
  });

  router.put('/shortlist/:studentId', ...guard, async (req, res) => {
    const studentId = parseId(req.params.studentId, STUDENT_NOT_FOUND);
    const changes = parseInput(ShortlistInputSchema, req.body ?? {});
    sendData(res, { entry: await shortlist.save(currentUser(req), studentId, changes) });
  });

  router.delete('/shortlist/:studentId', ...guard, async (req, res) => {
    const studentId = parseId(req.params.studentId, STUDENT_NOT_FOUND);
    await shortlist.remove(currentUser(req), studentId);
    sendData(res, { ok: true });
  });

  return router;
}
