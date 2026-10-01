import { useQuery } from '@tanstack/react-query';
import { useAuth } from '../auth/useAuth';
import { notificationsApi } from './endpoints';
import { qk } from './queryKeys';
import type { NotificationList } from './types';

/**
 * The bell's query. `NotificationsMenu` polls it (every 30 s); other readers share the cached payload, so the
 * Messages dot needs no polling of its own.
 */
export const notificationsQuery = {
  queryKey: qk.notifications,
  queryFn: notificationsApi.list,
} as const;

const selectUnreadMessages = (list: NotificationList): number => list.unreadMessages ?? 0;

/**
 * Message threads with unread messages for the signed-in user (`NotificationList.unreadMessages`); 0 for visitors
 * and while loading. Drives the Messages nav dot and the hamburger dot.
 */
export function useUnreadMessagesCount(): number {
  const { user } = useAuth();
  const query = useQuery({ ...notificationsQuery, enabled: Boolean(user), select: selectUnreadMessages });
  return user ? (query.data ?? 0) : 0;
}
