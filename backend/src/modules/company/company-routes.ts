import { Router } from 'express';
import { sendData } from '../../lib/http.js';
import { parseId } from '../../lib/ids.js';
import { parseInput } from '../../lib/validate.js';
import { currentUser } from '../../middleware/current-user.js';
import { requireAuth } from '../../middleware/session.js';
import { PROJECT_NOT_FOUND } from '../projects/project-service.js';
import { CreateProjectSchema, UpdateCompanySchema, UpdateProjectSchema } from './company-schemas.js';
import type { CompanyService } from './company-service.js';

/**
 * Company console, mounted at /api/company (a prefix shared with the Talent router), company accounts only. Every
 * route carries its own guard: no `router.use(...)`, so nothing leaks onto other routers on the same prefix.
 */
export function createCompanyRouter(company: CompanyService): Router {
  const router = Router();
  const companyOnly = requireAuth('company');

  router.get('/dashboard', companyOnly, async (req, res) => {
    sendData(res, await company.dashboard(currentUser(req)));
  });

  router.get('/projects', companyOnly, async (req, res) => {
    sendData(res, await company.listProjects(currentUser(req)));
  });

  router.post('/projects', companyOnly, async (req, res) => {
    const input = parseInput(CreateProjectSchema, req.body ?? {});
    const project = await company.createProject(currentUser(req), input);
    sendData(res, { project }, 201);
  });

  router.get('/projects/:id', companyOnly, async (req, res) => {
    const projectId = parseId(req.params.id, PROJECT_NOT_FOUND);
    sendData(res, await company.projectDetails(currentUser(req), projectId));
  });

  router.patch('/projects/:id', companyOnly, async (req, res) => {
    const projectId = parseId(req.params.id, PROJECT_NOT_FOUND);
    const changes = parseInput(UpdateProjectSchema, req.body ?? {});
    const project = await company.updateProject(currentUser(req), projectId, changes);
    sendData(res, { project });
  });

  router.patch('/profile', companyOnly, async (req, res) => {
    const changes = parseInput(UpdateCompanySchema, req.body ?? {});
    sendData(res, { company: await company.updateProfile(currentUser(req), changes) });
  });

  return router;
}
