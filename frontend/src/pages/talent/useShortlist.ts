import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { useMemo } from 'react';
import { toast } from 'sonner';
import { errorMessage } from '../../api/client';
import { shortlistApi } from '../../api/endpoints';
import { invalidateGroup, qk } from '../../api/queryKeys';
import type { ShortlistInput, ShortlistMark } from '../../api/types';
import { useAuth } from '../../auth/useAuth';

/** Shortlist data and mutations shared by the Talent page and the cross-track widgets (company viewers only). */

const MARKS_STALE_MS = 60_000;

export function useIsCompanyViewer(): boolean {
  const { user } = useAuth();
  return user?.role === 'company';
}

/** Every shortlisted student the company can reach; drives the bookmark toggles and "Your note". */
export function useShortlistMarks() {
  const isCompany = useIsCompanyViewer();
  return useQuery({ queryKey: qk.shortlistMarks, queryFn: () => shortlistApi.marks(), enabled: isCompany, staleTime: MARKS_STALE_MS });
}

export function useShortlistMark(studentId: string): ShortlistMark | null {
  const marks = useShortlistMarks();
  return useMemo(() => marks.data?.find((mark) => mark.studentId === studentId) ?? null, [marks.data, studentId]);
}

/** Every tag the company already uses, alphabetical (suggestions and the Shortlist tag filter). */
export function tagsOf(marks: readonly Pick<ShortlistMark, 'tags'>[]): readonly string[] {
  const byKey = new Map<string, string>();
  for (const tag of marks.flatMap((mark) => mark.tags)) {
    if (!byKey.has(tag.toLowerCase())) byKey.set(tag.toLowerCase(), tag);
  }
  return [...byKey.values()].sort((a, b) => a.localeCompare(b, 'en', { sensitivity: 'base' }));
}

function placeholderMark(studentId: string, previous: ShortlistMark | undefined): ShortlistMark {
  return previous ?? { studentId, note: '', tags: [], updatedAt: new Date().toISOString() };
}

/** Replaces (or adds, newest first) one mark in a copy of the list. */
function upsertMark(marks: readonly ShortlistMark[], mark: ShortlistMark): ShortlistMark[] {
  return [mark, ...marks.filter((item) => item.studentId !== mark.studentId)];
}

interface ToggleContext {
  readonly previous: readonly ShortlistMark[] | undefined;
}

async function applyOptimisticToggle(queryClient: QueryClient, studentId: string, add: boolean): Promise<ToggleContext> {
  await queryClient.cancelQueries({ queryKey: qk.shortlistMarks });
  const previous = queryClient.getQueryData<readonly ShortlistMark[]>(qk.shortlistMarks);
  const current = previous ?? [];
  const existing = current.find((mark) => mark.studentId === studentId);
  const next = add ? upsertMark(current, placeholderMark(studentId, existing)) : current.filter((mark) => mark.studentId !== studentId);
  queryClient.setQueryData<readonly ShortlistMark[]>(qk.shortlistMarks, next);
  return { previous };
}

/** Optimistic bookmark: flips `qk.shortlistMarks` at once, rolls back on error, then refreshes only the shortlist. */
export function useToggleShortlist(studentId: string, studentName: string) {
  const queryClient = useQueryClient();
  return useMutation<unknown, unknown, boolean, ToggleContext>({
    mutationFn: async (add) => (add ? shortlistApi.save(studentId) : shortlistApi.remove(studentId)),
    onMutate: (add) => applyOptimisticToggle(queryClient, studentId, add),
    onError: (error, add, context) => {
      if (context?.previous) queryClient.setQueryData(qk.shortlistMarks, context.previous);
      else queryClient.removeQueries({ queryKey: qk.shortlistMarks, exact: true });
      toast.error(errorMessage(error, add ? `Could not shortlist ${studentName}` : `Could not remove ${studentName}`));
    },
    onSettled: () => invalidateGroup(queryClient, 'shortlist'),
  });
}

/** Saves the private note and tags (adds the student to the shortlist when they are not on it yet). */
export function useSaveShortlistNote(studentId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: ShortlistInput) => shortlistApi.save(studentId, input),
    onSuccess: (mark) => {
      queryClient.setQueryData<readonly ShortlistMark[]>(qk.shortlistMarks, (current) => upsertMark(current ?? [], mark));
      toast.success('Note saved');
      return invalidateGroup(queryClient, 'shortlist');
    },
  });
}
