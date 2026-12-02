import type { Express } from 'express';
import type { AppDeps } from './app.js';
import { createApplicationRouter } from './modules/applications/application-routes.js';
import { createApplicationService } from './modules/applications/application-service.js';
import { createAssistantRouter } from './modules/assistant/assistant-routes.js';
import { createCertificateRouter } from './modules/certificates/certificate-routes.js';
import { createCompanyPublicRouter } from './modules/companies/company-public-routes.js';
import { createCompanyRouter } from './modules/company/company-routes.js';
import { createCompanyService } from './modules/company/company-service.js';
import { createInvitationRouter } from './modules/invitations/invitation-routes.js';
import { createMessageRouter } from './modules/messages/message-routes.js';
import { createNotificationRouter } from './modules/notifications/notification-routes.js';
import { createNotificationService } from './modules/notifications/notification-service.js';
import { createProjectRouter } from './modules/projects/project-routes.js';
import { createProjectService } from './modules/projects/project-service.js';
import { createStudentRouter } from './modules/students/student-routes.js';
import { createStudentService } from './modules/students/student-service.js';
import { createTalentRouter } from './modules/talent/talent-routes.js';

/**
 * Registers the domain routers. Routers mounted at /api only declare full sub-paths and guard each route
 * individually: they never call `router.use(...)`, so a guard can never leak onto the routers mounted after them.
 * The public routers (/api/companies, /api/certificates) come after the guarded ones.
 */
export function mountDomainRoutes(app: Express, deps: AppDeps): void {
  const { db } = deps;
  app.use('/api/projects', createProjectRouter(createProjectService(db)));
  app.use('/api', createApplicationRouter(createApplicationService(db)));
  app.use('/api', createInvitationRouter(deps));
  app.use('/api', createMessageRouter(deps));
  app.use('/api', createStudentRouter(createStudentService(db)));
  app.use('/api/company', createTalentRouter(deps));
  app.use('/api/company', createCompanyRouter(createCompanyService(db)));
  app.use('/api/notifications', createNotificationRouter(createNotificationService(db)));
  app.use('/api/assistant', createAssistantRouter(deps));
  app.use('/api/companies', createCompanyPublicRouter(deps));
  app.use('/api/certificates', createCertificateRouter(deps));
}
