import { type UseQueryResult, useQuery } from '@tanstack/react-query';
import { messagesApi } from '../../api/endpoints';
import { qk } from '../../api/queryKeys';
import type { MyApplication, ThreadList } from '../../api/types';
import { mayGreet } from './rowState';

/**
 * The thread list that decides between "Say hi to {Company}" and the icon-only MessageButton on fresh invitation
 * work. Loaded only while some row may greet; the page (which holds the list back until it settles) and the rows
 * share this one query, so a row never swaps one control for the other after its first paint.
 */
export function useGreetThreads(enabled: boolean): UseQueryResult<ThreadList> {
  return useQuery({ queryKey: qk.messageThreads, queryFn: () => messagesApi.threads(), enabled });
}

/**
 * The list waits only for the thread list's first answer. Once it has answered, even with an error, rows render
 * with what is known: a refetch of a failed, data-less query goes back to `pending`, and waiting on that again
 * would unmount the rows, whose remount retries the query, in a loop.
 */
export function isAwaitingGreetThreads(greets: boolean, threads: UseQueryResult<ThreadList>): boolean {
  return greets && threads.isPending && !threads.isFetched;
}

/** True when at least one row nudges the student to say hi (and so needs the thread list before it renders). */
export function anyMayGreet(applications: readonly MyApplication[] | undefined): boolean {
  return applications?.some(mayGreet) ?? false;
}
