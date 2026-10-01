import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CircleAlert } from 'lucide-react';
import { useCallback, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router';
import { toast } from 'sonner';
import { errorMessage } from '../../../api/client';
import { projectsApi, studentsApi } from '../../../api/endpoints';
import { qk } from '../../../api/queryKeys';
import type { StudentProfile, UpdateProfileInput } from '../../../api/types';
import { Button, ButtonLink } from '../../../components/ui/Button';
import { focusField, useFocusFromHash } from './FormSection';
import {
  firstErrorField,
  hasErrors,
  serverFieldErrors,
  toFormValues,
  toUpdateInput,
  validateProfileForm,
  withoutError,
  type ProfileFormErrors,
} from './profileForm';
import {
  AboutSection,
  BasicsSection,
  EducationSection,
  LinksSection,
  SkillsSection,
  type FieldChangeHandler,
} from './ProfileFormSections';

const SUGGESTIONS_STALE_MS = 5 * 60_000;

function FormAlert({ message }: { readonly message: string }) {
  return (
    <div role="alert" className="flex items-start gap-2.5 rounded-lg border border-danger/25 bg-danger-bg px-3.5 py-3">
      <CircleAlert nonScalingStroke className="mt-px size-4 shrink-0 text-danger-ink" aria-hidden />
      <p className="text-14 leading-[1.45] text-danger-ink">{message}</p>
    </div>
  );
}

/** The white form sheet; initialised once from the loaded profile. */
export function EditProfileForm({ profile }: { readonly profile: StudentProfile }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [values, setValues] = useState(() => toFormValues(profile));
  const [serverErrors, setServerErrors] = useState<ProfileFormErrors>({});
  const [submitAttempted, setSubmitAttempted] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const filters = useQuery({
    queryKey: qk.projectFilters,
    queryFn: projectsApi.filters,
    staleTime: SUGGESTIONS_STALE_MS,
  });
  useFocusFromHash();

  // After the first submit attempt the client rules re-run on every change.
  const errors: ProfileFormErrors = { ...serverErrors, ...(submitAttempted ? validateProfileForm(values) : {}) };

  const mutation = useMutation({
    mutationFn: (input: UpdateProfileInput) => studentsApi.updateMyProfile(input),
    onSuccess: (payload) => {
      // Mark other student data (passport, public profile) stale, then seed the fresh own profile.
      void queryClient.invalidateQueries({ queryKey: qk.students, refetchType: 'none' });
      queryClient.setQueryData(qk.myProfile, payload);
      void queryClient.invalidateQueries({ queryKey: qk.me });
      toast.success('Profile updated');
      navigate('/profile');
    },
    onError: (error) => {
      const fieldErrors = serverFieldErrors(error);
      if (hasErrors(fieldErrors)) {
        setServerErrors(fieldErrors);
        focusField(firstErrorField(fieldErrors));
      } else {
        setFormError(errorMessage(error));
      }
    },
  });

  const onFieldChange = useCallback<FieldChangeHandler>((field, value) => {
    setValues((current) => ({ ...current, [field]: value }));
    setServerErrors((current) => withoutError(current, field));
  }, []);

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmitAttempted(true);
    setFormError(null);
    const found = validateProfileForm(values);
    if (hasErrors(found)) {
      focusField(firstErrorField(found));
      return;
    }
    mutation.mutate(toUpdateInput(values));
  };

  const section = { values, errors, onFieldChange };
  return (
    <form
      noValidate
      onSubmit={onSubmit}
      aria-label="Edit profile"
      className="flex flex-col gap-7 rounded-xl border border-line bg-white p-6 shadow-card sm:p-10"
    >
      <BasicsSection {...section} avatarUrl={profile.avatarUrl} />
      <AboutSection {...section} />
      <EducationSection {...section} />
      <SkillsSection {...section} suggestions={filters.data?.skills ?? []} />
      <LinksSection {...section} />
      {formError && <FormAlert message={formError} />}
      <div className="h-px bg-line" aria-hidden />
      <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end sm:gap-4">
        <ButtonLink to="/profile" variant="secondary" size="lg">
          Cancel
        </ButtonLink>
        <Button type="submit" size="lg" loading={mutation.isPending}>
          Save changes
        </Button>
      </div>
    </form>
  );
}
