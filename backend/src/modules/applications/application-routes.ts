import { type Request, type RequestHandler, Router } from 'express';
import type { z } from 'zod';
import { sendData } from '../../lib/http.js';
import { parseId } from '../../lib/ids.js';
import { parseInput } from '../../lib/validate.js';
import { currentUser } from '../../middleware/current-user.js';
import { requireAuth } from '../../middleware/session.js';
import type { AuthUser } from '../auth/types.js';
import { PROJECT_NOT_FOUND } from '../projects/project-service.js';
import {
  ApplySchema,
  DeclineSchema,
  EndEngagementSchema,
  LeaveProjectSchema,
  MyApplicationsQuerySchema,
  RequestChangesSchema,
  ReviewSchema,
  SubmissionSchema,
} from './application-schemas.js';
import { APPLICATION_NOT_FOUND, type ApplicationService } from './application-service.js';

function applicationIdOf(req: Request): string {
  return parseId(req.params.id, APPLICATION_NOT_FOUND);
}

type Action<I, T> = (user: AuthUser, applicationId: string, input: I) => Promise<T>;

/**
 * One workflow action: the path id first (malformed → 404), then the body (a request without a body counts as `{}`,
 * so optional inputs such as a decline reason work without one), answered as `{ [key]: result }`.
 */
function actionHandler<S extends z.ZodType, T>(key: 'application' | 'applicant', schema: S, run: Action<z.infer<S>, T>) {
  const handler: RequestHandler = async (req, res) => {
    const applicationId = applicationIdOf(req);
    const input = parseInput(schema, req.body ?? {});
    sendData(res, { [key]: await run(currentUser(req), applicationId, input) });
  };
  return handler;
}

/** Student-side and shared read routes. */
function addStudentRoutes(router: Router, applications: ApplicationService): void {
  const student = requireAuth('student');

  router.post('/projects/:id/applications', student, async (req, res) => {
    const projectId = parseId(req.params.id, PROJECT_NOT_FOUND);
    const input = parseInput(ApplySchema, req.body ?? {});
    const application = await applications.apply(currentUser(req), projectId, input);
    sendData(res, { application }, 201);
  });

  router.get('/me/applications', student, async (req, res) => {
    const { tab } = parseInput(MyApplicationsQuerySchema, req.query);
    sendData(res, await applications.listMine(currentUser(req), tab));
  });

  router.get('/applications/:id', requireAuth(), async (req, res) => {
    const application = await applications.getForViewer(currentUser(req), applicationIdOf(req));
    sendData(res, { application });
  });

  router.get('/applications/:id/events', requireAuth(), async (req, res) => {
    sendData(res, await applications.listEvents(currentUser(req), applicationIdOf(req)));
  });

  router.post('/applications/:id/withdraw', student, async (req, res) => {
    const application = await applications.withdraw(currentUser(req), applicationIdOf(req));
    sendData(res, { application });
  });
  router.post(
    '/applications/:id/submission',
    student,
    actionHandler('application', SubmissionSchema, (user, id, input) => applications.submit(user, id, input)),
  );
  router.post(
    '/applications/:id/leave',
    student,
    actionHandler('application', LeaveProjectSchema, (user, id, input) => applications.leave(user, id, input)),
  );
}

/** Decisions of the owning company. */
function addCompanyRoutes(router: Router, applications: ApplicationService): void {
  const company = requireAuth('company');

  router.post('/applications/:id/accept', company, async (req, res) => {
    const applicant = await applications.accept(currentUser(req), applicationIdOf(req));
    sendData(res, { applicant });
  });
  router.post(
    '/applications/:id/decline',
    company,
    actionHandler('applicant', DeclineSchema, (user, id, input) => applications.decline(user, id, input)),
  );
  router.post(
    '/applications/:id/request-changes',
    company,
    actionHandler('applicant', RequestChangesSchema, (user, id, input) => applications.requestChanges(user, id, input)),
  );
  router.post(
    '/applications/:id/end',
    company,
    actionHandler('applicant', EndEngagementSchema, (user, id, input) => applications.endEngagement(user, id, input)),
  );
  router.post(
    '/applications/:id/review',
    company,
    actionHandler('applicant', ReviewSchema, (user, id, input) => applications.review(user, id, input)),
  );
}

/** Application workflow routes; mounted at /api, so every route declares its full path and its own guard. */
export function createApplicationRouter(applications: ApplicationService): Router {
  const router = Router();
  addStudentRoutes(router, applications);
  addCompanyRoutes(router, applications);
  return router;
}
