import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { studentsApi } from '../../api/endpoints';
import { invalidateGroup, qk } from '../../api/queryKeys';
import type { StudentProfilePayload, StudentVisibility, UpdateVisibilityInput } from '../../api/types';

/** Writes fresh settings into the cached own profile, so every control and header pill updates at once. */
function withVisibility(payload: StudentProfilePayload | undefined, visibility: StudentVisibility) {
  if (!payload) return payload;
  return {
    ...payload,
    visibility,
    profile: { ...payload.profile, discoverable: visibility.discoverable, availability: visibility.availability },
  };
}

function applyVisibility(queryClient: QueryClient, visibility: StudentVisibility): Promise<void> {
  queryClient.setQueryData<StudentProfilePayload>(qk.myProfile, (current) => withVisibility(current, visibility));
  return invalidateGroup(queryClient, 'visibility');
}

/** PATCH /api/me/visibility; omitted fields keep their value. */
export function useUpdateVisibility() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: UpdateVisibilityInput) => studentsApi.updateVisibility(input),
    onSuccess: (visibility) => void applyVisibility(queryClient, visibility),
  });
}

/** DELETE /api/me/blocks/:companyId (idempotent). */
export function useUnblockCompany() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (companyId: string) => studentsApi.unblockCompany(companyId),
    onSuccess: (visibility) => void applyVisibility(queryClient, visibility),
  });
}

/** The signed-in student's own settings (from the own-profile query); null while loading or when not the owner. */
export function useOwnVisibility(enabled: boolean): StudentVisibility | null {
  const query = useQuery({ queryKey: qk.myProfile, queryFn: studentsApi.myProfile, enabled });
  return enabled ? (query.data?.visibility ?? null) : null;
}
