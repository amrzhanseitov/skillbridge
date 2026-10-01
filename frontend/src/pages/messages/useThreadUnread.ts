import { useQuery } from '@tanstack/react-query';
import { messagesApi, notificationsApi } from '../../api/endpoints';
import { qk } from '../../api/queryKeys';
import type { NotificationList } from '../../api/types';
import { useAuth } from '../../auth/useAuth';
import { THREAD_LIST_POLL_MS } from '../../lib/limits';
import { hasUnreadThread } from './threadMessages';

const hasUnreadMessages = (list: NotificationList): boolean => (list.unreadMessages ?? 0) > 0;

/**
 * Whether this application's thread has unread messages. Reads the bell's cached payload (never fetches it) and
 * loads the thread list only while that payload says some thread is unread, so pages full of MessageButtons add
 * no polling of their own.
 */
export function useThreadUnread(applicationId: string): boolean {
  const { user } = useAuth();
  const anyUnread =
    useQuery({
      queryKey: qk.notifications,
      queryFn: () => notificationsApi.list(),
      enabled: false,
      select: hasUnreadMessages,
    }).data ?? false;
  const threads = useQuery({
    queryKey: qk.messageThreads,
    queryFn: () => messagesApi.threads(),
    enabled: Boolean(user) && anyUnread,
    staleTime: THREAD_LIST_POLL_MS,
  });
  return anyUnread && hasUnreadThread(threads.data, applicationId);
}
