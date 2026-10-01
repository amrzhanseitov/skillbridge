import { Router } from 'express';
import { sendData } from '../../lib/http.js';
import { parseId } from '../../lib/ids.js';
import { parseInput } from '../../lib/validate.js';
import { currentUser } from '../../middleware/current-user.js';
import { requireAuth } from '../../middleware/session.js';
import { UpdateProfileSchema, UpdateVisibilitySchema } from './student-schemas.js';
import { COMPANY_NOT_FOUND, STUDENT_NOT_FOUND, type StudentService } from './student-service.js';

/**
 * Student profile, Skill Passport, visibility and block routes; mounted at /api (they live under /me and
 * /students). Every route is guarded on its own: no router-level middleware on a shared prefix.
 */
export function createStudentRouter(students: StudentService): Router {
  const router = Router();

  router.get('/me/profile', requireAuth('student'), async (req, res) => {
    sendData(res, await students.ownProfile(currentUser(req).id));
  });

  router.patch('/me/profile', requireAuth('student'), async (req, res) => {
    const changes = parseInput(UpdateProfileSchema, req.body ?? {});
    sendData(res, await students.updateProfile(currentUser(req).id, changes));
  });

  router.patch('/me/visibility', requireAuth('student'), async (req, res) => {
    const changes = parseInput(UpdateVisibilitySchema, req.body ?? {});
    sendData(res, { visibility: await students.updateVisibility(currentUser(req).id, changes) });
  });

  router.put('/me/blocks/:companyId', requireAuth('student'), async (req, res) => {
    const companyId = parseId(req.params.companyId, COMPANY_NOT_FOUND);
    sendData(res, { visibility: await students.blockCompany(currentUser(req).id, companyId) });
  });

  router.delete('/me/blocks/:companyId', requireAuth('student'), async (req, res) => {
    const companyId = parseId(req.params.companyId, COMPANY_NOT_FOUND);
    sendData(res, { visibility: await students.unblockCompany(currentUser(req).id, companyId) });
  });

  router.get('/me/passport', requireAuth('student'), async (req, res) => {
    sendData(res, await students.ownPassport(currentUser(req).id));
  });

  router.get('/students/:id/profile', async (req, res) => {
    const studentId = parseId(req.params.id, STUDENT_NOT_FOUND);
    sendData(res, await students.viewProfile(studentId, req.auth));
  });

  router.get('/students/:id/passport', async (req, res) => {
    const studentId = parseId(req.params.id, STUDENT_NOT_FOUND);
    sendData(res, await students.viewPassport(studentId, req.auth));
  });

  return router;
}
