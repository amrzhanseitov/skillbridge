/** In-app notifications (the bell). */

export interface AppNotification {
  readonly id: string;
  /** Never contains a chat message body or an invitation message. */
  readonly message: string;
  /** In-app path such as "/my-projects?tab=active". */
  readonly link: string;
  readonly readAt: string | null;
  readonly createdAt: string;
}

export interface NotificationList {
  /** Latest 20. */
  readonly items: readonly AppNotification[];
  /** All unread notifications, not only the listed ones. */
  readonly unreadCount: number;
  /** v0.0.2: message threads with unread messages for the viewer; drives the Messages nav dot (no extra polling). */
  readonly unreadMessages: number;
}
