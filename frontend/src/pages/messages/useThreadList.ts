import { useQuery } from '@tanstack/react-query';
import { messagesApi } from '../../api/endpoints';
import { qk } from '../../api/queryKeys';
import { THREAD_LIST_POLL_MS } from '../../lib/limits';
import { usePageVisible } from './usePageVisible';

/** The inbox thread list, polled every 30 s while the tab is visible (only /messages uses it). */
export function useThreadList() {
  const visible = usePageVisible();
  return useQuery({
    queryKey: qk.messageThreads,
    queryFn: () => messagesApi.threads(),
    refetchInterval: visible ? THREAD_LIST_POLL_MS : false,
  });
}
