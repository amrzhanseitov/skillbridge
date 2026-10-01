import { useQueryClient, type QueryKey } from '@tanstack/react-query';
import { useCallback } from 'react';
import { INVALIDATE } from '../../../api/queryKeys';

/**
 * Returns a function that invalidates what an applicant or listing mutation can change (the `workflow` group:
 * console, applications, marketplace, students, the bell and message threads) plus `extra` keys, and resolves once
 * the active queries have refetched. Return it from `onSuccess` so buttons stay busy until the lists are fresh.
 */
export function useInvalidateCompanyData(): (extra?: readonly QueryKey[]) => Promise<void> {
  const queryClient = useQueryClient();
  return useCallback(
    async (extra: readonly QueryKey[] = []) => {
      await Promise.all([...INVALIDATE.workflow, ...extra].map((queryKey) => queryClient.invalidateQueries({ queryKey })));
    },
    [queryClient],
  );
}
