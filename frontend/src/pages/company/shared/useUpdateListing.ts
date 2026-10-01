import { useMutation } from '@tanstack/react-query';
import { toast } from 'sonner';
import { errorMessage } from '../../../api/client';
import { companyApi } from '../../../api/endpoints';
import { qk } from '../../../api/queryKeys';
import type { ProjectDetails, UpdateProjectInput } from '../../../api/types';
import { useInvalidateCompanyData } from './useInvalidateCompanyData';

interface UseUpdateListingOptions {
  /** Toast text on success, from the updated project and the input that was sent. */
  readonly successMessage: (project: ProjectDetails, input: UpdateProjectInput) => string;
  readonly onSuccess?: () => void;
}

/**
 * PATCH /api/company/projects/:id (status, deadline, declinePending). Errors are toasted; on success the console,
 * the marketplace and invitations (whose expiry follows the listing) are refreshed.
 */
export function useUpdateListing(projectId: string, { successMessage, onSuccess }: UseUpdateListingOptions) {
  const invalidate = useInvalidateCompanyData();
  return useMutation({
    mutationFn: (input: UpdateProjectInput) => companyApi.updateProject(projectId, input),
    onSuccess: (project, input) => {
      toast.success(successMessage(project, input));
      onSuccess?.();
      return invalidate([qk.invitations]);
    },
    onError: (error) => toast.error(errorMessage(error)),
  });
}
