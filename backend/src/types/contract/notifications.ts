/** Mirror of `frontend/src/api/contract/notifications.ts` (field docs live there). */

export interface AppNotification {
  readonly id: string;
  readonly message: string;
  readonly link: string;
  readonly readAt: string | null;
  readonly createdAt: string;
}

export interface NotificationList {
  readonly items: readonly AppNotification[];
  readonly unreadCount: number;
  readonly unreadMessages: number;
}
