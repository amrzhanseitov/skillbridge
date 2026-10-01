import { type Request, Router } from 'express';
import type { AppDeps } from '../../app.js';
import { sendData } from '../../lib/http.js';
import { parseId } from '../../lib/ids.js';
import { parseInput } from '../../lib/validate.js';
import { currentUser } from '../../middleware/current-user.js';
import { userRateLimit } from '../../middleware/rate-limit.js';
import { requireAuth } from '../../middleware/session.js';
import { PROJECT_NOT_FOUND } from '../projects/project-service.js';
import {
  AcceptInvitationSchema,
  CompanyInvitationQuerySchema,
  DeclineInvitationSchema,
  InviteSchema,
  MyInvitationsQuerySchema,
} from './invitation-schemas.js';
import { createInvitationService, INVITATION_NOT_FOUND } from './invitation-service.js';

const FIFTEEN_MINUTES = 15 * 60 * 1000;
/** Invitations sent per user per 15 minutes (a time-window limiter; quotas are 409s in the service). */
const INVITE_RATE = { windowMs: FIFTEEN_MINUTES, limit: 30 } as const;

function invitationIdOf(req: Request): string {
  return parseId(req.params.id, INVITATION_NOT_FOUND);
}

/**
 * Direct invitations, mounted with `app.use('/api', …)` (docs/api-contract.md, "Invitations"):
 * POST /company/projects/:id/invitations, GET /company/invitations, POST /company/invitations/:id/cancel,
 * GET /me/invitations, POST /invitations/:id/accept, POST /invitations/:id/decline.
 * Mounted at /api: declare full sub-paths and guard each route individually, never `router.use(...)`.
 */
export function createInvitationRouter({ config, db }: AppDeps): Router {
  const router = Router();
  const invitations = createInvitationService(db);
  const inviteLimit = userRateLimit(config, INVITE_RATE);

  router.post('/company/projects/:id/invitations', requireAuth('company'), inviteLimit, async (req, res) => {
    const projectId = parseId(req.params.id, PROJECT_NOT_FOUND);
    const input = parseInput(InviteSchema, req.body ?? {});
    const invitation = await invitations.invite(currentUser(req), projectId, input);
    sendData(res, { invitation }, 201);
  });

  router.get('/company/invitations', requireAuth('company'), async (req, res) => {
    const query = parseInput(CompanyInvitationQuerySchema, req.query);
    sendData(res, await invitations.listForCompany(currentUser(req), query));
  });

  router.post('/company/invitations/:id/cancel', requireAuth('company'), async (req, res) => {
    const invitation = await invitations.cancel(currentUser(req), invitationIdOf(req));
    sendData(res, { invitation });
  });

  router.get('/me/invitations', requireAuth('student'), async (req, res) => {
    const { status } = parseInput(MyInvitationsQuerySchema, req.query);
    sendData(res, await invitations.listMine(currentUser(req), status));
  });

  router.post('/invitations/:id/accept', requireAuth('student'), async (req, res) => {
    const invitationId = invitationIdOf(req);
    const input = parseInput(AcceptInvitationSchema, req.body ?? {});
    const application = await invitations.accept(currentUser(req), invitationId, input);
    sendData(res, { application });
  });

  router.post('/invitations/:id/decline', requireAuth('student'), async (req, res) => {
    const invitationId = invitationIdOf(req);
    const input = parseInput(DeclineInvitationSchema, req.body ?? {});
    const invitation = await invitations.decline(currentUser(req), invitationId, input);
    sendData(res, { invitation });
  });

  return router;
}
