import { Router } from 'express';
import { sendData } from '../../lib/http.js';
import { parseId } from '../../lib/ids.js';
import { parseInput } from '../../lib/validate.js';
import { currentUser } from '../../middleware/current-user.js';
import { requireAuth } from '../../middleware/session.js';
import { ProjectListQuerySchema, RecommendedQuerySchema } from './project-schemas.js';
import { PROJECT_NOT_FOUND, type ProjectService } from './project-service.js';

/** Public marketplace, mounted at /api/projects. Guards are per route (no router-level middleware). */
export function createProjectRouter(projects: ProjectService): Router {
  const router = Router();

  router.get('/', async (req, res) => {
    const query = parseInput(ProjectListQuerySchema, req.query);
    const { items, meta } = await projects.list(query, req.auth);
    sendData(res, items, 200, meta);
  });

  // Declared before /:id so "filters" and "recommended" are never treated as project ids.
  router.get('/filters', async (_req, res) => {
    sendData(res, await projects.filters());
  });

  router.get('/recommended', requireAuth('student'), async (req, res) => {
    const { limit } = parseInput(RecommendedQuerySchema, req.query);
    sendData(res, await projects.recommended(currentUser(req).id, limit));
  });

  router.get('/:id', async (req, res) => {
    const projectId = parseId(req.params.id, PROJECT_NOT_FOUND);
    sendData(res, await projects.details(projectId, req.auth));
  });

  return router;
}
