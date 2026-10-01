import { Router } from 'express';
import { sendData } from '../../lib/http.js';
import { parseId } from '../../lib/ids.js';
import { currentUser } from '../../middleware/current-user.js';
import { requireAuth } from '../../middleware/session.js';
import { NOTIFICATION_NOT_FOUND, type NotificationService } from './notification-service.js';

/** Mounted at /api/notifications (its own prefix); every route needs a signed-in user of any role. */
export function createNotificationRouter(notifications: NotificationService): Router {
  const router = Router();

  router.get('/', requireAuth(), async (req, res) => {
    sendData(res, await notifications.list(currentUser(req).id));
  });

  router.post('/read-all', requireAuth(), async (req, res) => {
    sendData(res, await notifications.readAll(currentUser(req).id));
  });

  router.post('/:id/read', requireAuth(), async (req, res) => {
    const notificationId = parseId(req.params.id, NOTIFICATION_NOT_FOUND);
    sendData(res, await notifications.readOne(currentUser(req).id, notificationId));
  });

  return router;
}
