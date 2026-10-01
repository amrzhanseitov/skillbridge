import type { Db } from '../../db/pool.js';
import { notFound } from '../../lib/errors.js';
import type { NotificationList } from '../../types/api.js';
import { createNotificationRepository } from './notification-repository.js';

const LATEST_LIMIT = 20;

export const NOTIFICATION_NOT_FOUND = 'Notification not found';

export interface NotificationService {
  list(userId: string): Promise<NotificationList>;
  readAll(userId: string): Promise<{ readonly unreadCount: number }>;
  /** Marks one of the user's notifications read (idempotent); 404 when it is not theirs. */
  readOne(userId: string, notificationId: string): Promise<{ readonly unreadCount: number }>;
}

export function createNotificationService(db: Db): NotificationService {
  const notifications = createNotificationRepository(db);
  return {
    async list(userId) {
      const [items, unreadCount, unreadMessages] = await Promise.all([
        notifications.listLatest(userId, LATEST_LIMIT),
        notifications.countUnread(userId),
        notifications.countUnreadThreads(userId),
      ]);
      return { items, unreadCount, unreadMessages };
    },
    async readAll(userId) {
      await notifications.markAllRead(userId);
      return { unreadCount: 0 };
    },
    async readOne(userId, notificationId) {
      if (!(await notifications.markOneRead(userId, notificationId))) throw notFound(NOTIFICATION_NOT_FOUND);
      return { unreadCount: await notifications.countUnread(userId) };
    },
  };
}
