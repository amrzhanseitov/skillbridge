import { useQueryClient } from '@tanstack/react-query';
import { useCallback } from 'react';
import { invalidateGroup } from '../../api/queryKeys';

/**
 * Returns a function that invalidates (and refetches the active) queries touched by withdraw / submit / leave: the
 * `workflow` group (lists, project pages, passport, notifications and conversations, whose `canSend` changes).
 * Awaiting it before closing a dialog means the list already shows the new status when the dialog disappears.
 */
export function useRefreshAfterApplicationChange(): () => Promise<void> {
  const queryClient = useQueryClient();
  return useCallback(() => invalidateGroup(queryClient, 'workflow'), [queryClient]);
}
