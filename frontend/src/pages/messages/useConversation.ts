import { type QueryClient, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { toast } from 'sonner';
import { errorMessage, isApiError } from '../../api/client';
import { messagesApi } from '../../api/endpoints';
import { invalidateGroup, qk } from '../../api/queryKeys';
import type { MessageThread } from '../../api/types';
import { THREAD_POLL_MS } from '../../lib/limits';
import { appendMessage, mergeMessages } from './threadMessages';
import { usePageVisible } from './usePageVisible';

/** First load: the latest 200. Later (polling, invalidation): only messages newer than the last one, merged in. */
async function fetchThread(queryClient: QueryClient, applicationId: string): Promise<MessageThread> {
  const current = queryClient.getQueryData<MessageThread>(qk.thread(applicationId));
  const last = current?.items[current.items.length - 1];
  if (!current || !last) return messagesApi.thread(applicationId);
  const fresh = await messagesApi.thread(applicationId, last.createdAt);
  return { ...fresh, items: mergeMessages(current.items, fresh.items) };
}

/** The open thread, polled every 10 s while the tab is visible; `active = false` keeps it idle (closed drawer). */
export function useThread(applicationId: string, active: boolean) {
  const queryClient = useQueryClient();
  const visible = usePageVisible();
  return useQuery({
    queryKey: qk.thread(applicationId),
    queryFn: () => fetchThread(queryClient, applicationId),
    enabled: active,
    refetchInterval: active && visible ? THREAD_POLL_MS : false,
  });
}

/**
 * Marks the thread read when it opens and whenever a new message from the other side arrives while it is open and
 * visible; this also clears its message notification (bell and nav dot).
 */
export function useMarkThreadRead(applicationId: string, thread: MessageThread | undefined, active: boolean): void {
  const queryClient = useQueryClient();
  const visible = usePageVisible();
  const { mutate } = useMutation({
    mutationFn: () => messagesApi.markRead(applicationId),
    onSuccess: () => invalidateGroup(queryClient, 'threadRead'),
  });
  const theirs = thread ? thread.items.filter((item) => !item.mine).length : -1;
  const ready = active && visible && theirs >= 0;
  useEffect(() => {
    if (ready) mutate();
  }, [ready, theirs, applicationId, mutate]);
}

/** Sends a message: appends it to the open thread, then refreshes the thread list. */
export function useSendMessage(applicationId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: string) => messagesApi.send(applicationId, { body }),
    onSuccess: (message) => {
      queryClient.setQueryData<MessageThread>(qk.thread(applicationId), (current) =>
        current ? appendMessage(current, message) : current,
      );
      void invalidateGroup(queryClient, 'messageSent');
    },
    onError: (error) => {
      toast.error(errorMessage(error, 'Your message could not be sent. Please try again.'));
      // 409: the thread became read-only (closed, blocked, waiting for a reply): show why.
      if (isApiError(error) && error.status === 409) {
        void queryClient.invalidateQueries({ queryKey: qk.thread(applicationId) });
      }
    },
  });
}

/** Everything a conversation view needs: the polled thread (marked read while visible) and sending. */
export function useConversation(applicationId: string, active = true) {
  const thread = useThread(applicationId, active);
  useMarkThreadRead(applicationId, thread.data, active);
  const send = useSendMessage(applicationId);
  return { thread, send };
}

export type ConversationState = ReturnType<typeof useConversation>;
