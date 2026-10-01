import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { Bell, BellOff } from 'lucide-react';
import { useCallback, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { toast } from 'sonner';
import { errorMessage } from '../../api/client';
import { notificationsApi } from '../../api/endpoints';
import { qk } from '../../api/queryKeys';
import type { AppNotification, NotificationList } from '../../api/types';
import { notificationsQuery } from '../../api/useUnreadMessagesCount';
import { cn } from '../../lib/cn';
import { formatRelativeTime } from '../../lib/format';
import { NOTIFICATIONS_POLL_MS } from '../../lib/limits';
import { useDismiss } from '../../lib/useDismiss';
import { Spinner } from '../ui/PageState';

function NotificationItem({ item, onOpen }: { readonly item: AppNotification; readonly onOpen: (item: AppNotification) => void }) {
  const unread = !item.readAt;
  return (
    <li>
      <button
        type="button"
        onClick={() => onOpen(item)}
        className="flex w-full items-start gap-3 rounded-lg px-3 py-3 text-left hover:bg-subtle"
      >
        <span
          aria-hidden
          className={cn('mt-1.5 size-2 shrink-0 rounded-full', unread ? 'bg-info' : 'bg-transparent')}
        />
        <span className="flex flex-col gap-1">
          <span className={cn('text-14 leading-[1.4]', unread ? 'font-semibold text-navy' : 'font-medium text-body')}>
            {item.message}
            {unread && <span className="sr-only"> (unread)</span>}
          </span>
          <span className="text-12 text-muted">{formatRelativeTime(item.createdAt)}</span>
        </span>
      </button>
    </li>
  );
}

/** The cached list with one item (or every item) marked read, as a new object. */
function markReadInCache(
  queryClient: QueryClient,
  isTarget: (item: AppNotification) => boolean,
  unreadCount: (current: NotificationList) => number,
): void {
  const now = new Date().toISOString();
  queryClient.setQueryData<NotificationList>(qk.notifications, (current) =>
    current
      ? {
          ...current,
          unreadCount: unreadCount(current),
          items: current.items.map((item) => (item.readAt || !isTarget(item) ? item : { ...item, readAt: now })),
        }
      : current,
  );
}

/** Per-item read (optimistic, rolled back by a refetch on error) and "Mark all as read". */
function useNotificationMutations() {
  const queryClient = useQueryClient();
  const refresh = () => queryClient.invalidateQueries({ queryKey: qk.notifications });

  const readOne = useMutation({
    mutationFn: (item: AppNotification) => notificationsApi.read(item.id),
    onMutate: (item) => {
      markReadInCache(queryClient, (candidate) => candidate.id === item.id, (current) => Math.max(0, current.unreadCount - 1));
    },
    onSuccess: ({ unreadCount }, item) => {
      markReadInCache(queryClient, (candidate) => candidate.id === item.id, () => unreadCount);
    },
    // A 404 means the notification is gone: the refetch shows the truth either way.
    onError: () => void refresh(),
  });

  const readAll = useMutation({
    mutationFn: notificationsApi.readAll,
    onSuccess: () => markReadInCache(queryClient, () => true, () => 0),
    onError: (error) => {
      toast.error(errorMessage(error));
      void refresh();
    },
  });

  return { readOne, readAll };
}

/** The bell: opening it marks nothing; clicking an item marks that item read, "Mark all as read" marks them all. */
export function NotificationsMenu() {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();
  const query = useQuery({ ...notificationsQuery, refetchInterval: NOTIFICATIONS_POLL_MS });
  const unreadCount = query.data?.unreadCount ?? 0;
  const { readOne, readAll } = useNotificationMutations();

  const close = useCallback(() => setOpen(false), []);
  useDismiss(ref, open, close);

  const openItem = (item: AppNotification) => {
    close();
    if (!item.readAt) readOne.mutate(item);
    if (item.link.startsWith('/')) navigate(item.link);
  };

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((current) => !current)}
        aria-expanded={open}
        aria-haspopup="true"
        aria-label={unreadCount > 0 ? `Notifications, ${unreadCount} unread` : 'Notifications'}
        className="relative flex size-10 items-center justify-center rounded-full border border-line text-body transition-colors hover:bg-subtle hover:text-navy"
      >
        <Bell size={18} className="size-[18px]" strokeWidth={2} nonScalingStroke aria-hidden />
        {unreadCount > 0 && (
          <span aria-hidden className="absolute top-2 right-2.5 size-2 rounded-full bg-danger ring-2 ring-white" />
        )}
      </button>
      {open && (
        <div className="absolute right-0 top-12 z-50 w-[min(380px,calc(100vw-32px))] animate-pop-in rounded-xl border border-line bg-white shadow-popover">
          <div className="flex items-center justify-between border-b border-line px-4 py-3.5">
            <h2 className="text-15 font-bold text-navy">Notifications</h2>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={() => readAll.mutate()}
                disabled={readAll.isPending}
                className="text-13 font-semibold text-info-ink hover:underline disabled:opacity-50"
              >
                Mark all as read
              </button>
            )}
          </div>
          <div className="max-h-[420px] overflow-y-auto p-1.5">
            {query.isPending && (
              <div className="flex justify-center py-8">
                <Spinner />
              </div>
            )}
            {query.isError && <p className="px-3 py-6 text-center text-14 text-body">Could not load notifications.</p>}
            {query.data && query.data.items.length === 0 && (
              <div className="flex flex-col items-center gap-2 px-3 py-8 text-center">
                <BellOff className="size-6 text-muted" aria-hidden />
                <p className="text-14 font-medium text-body">You're all caught up</p>
              </div>
            )}
            {query.data && query.data.items.length > 0 && (
              <ul className="flex flex-col">
                {query.data.items.map((item) => (
                  <NotificationItem key={item.id} item={item} onOpen={openItem} />
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
