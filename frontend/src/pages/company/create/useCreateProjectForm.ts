import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router';
import { toast } from 'sonner';
import { errorMessage, isApiError } from '../../../api/client';
import { companyApi } from '../../../api/endpoints';
import { qk } from '../../../api/queryKeys';
import type { CreateProjectInput } from '../../../api/types';
import { focusFieldById } from '../shared/focusField';
import { inputIdFor } from './fieldIds';
import {
  addListItem,
  DELIVERABLE_RULES,
  firstInvalidField,
  initialProjectForm,
  isProjectFormDirty,
  serverProjectErrors,
  SKILL_RULES,
  toCreateProjectInput,
  validateProjectForm,
  type ListRules,
  type ProjectFormErrors,
  type ProjectFormField,
  type ProjectFormValues,
} from './projectForm';

/** Which error a value change clears (e.g. toggling "Paid" clears the stipend error). */
const ERROR_FIELD: Record<keyof ProjectFormValues, ProjectFormField> = {
  title: 'title',
  category: 'category',
  description: 'description',
  skills: 'skills',
  deliverables: 'deliverables',
  durationWeeks: 'durationWeeks',
  deadline: 'deadline',
  workFormat: 'workFormat',
  location: 'location',
  isPaid: 'stipend',
  stipend: 'stipend',
};

function focusField(field: ProjectFormField, values: ProjectFormValues): void {
  focusFieldById(inputIdFor(field, values.workFormat));
}

interface CommittedDraft {
  readonly items: readonly string[];
  readonly draft: string;
  /** Why the typed text could not be added (too long / list full); the submit is blocked so nothing is lost. */
  readonly error?: string;
}

/** Moves text left in a tag/checklist input into the list on submit, so nothing typed is lost. */
function commitDraft(items: readonly string[], draft: string, rules: ListRules): CommittedDraft {
  const result = addListItem(items, draft, rules);
  if (result.ok) return { items: result.items, draft: '' };
  // A duplicate is already on the list, so dropping the typed text loses nothing.
  if (result.reason === 'duplicate') return { items, draft: '' };
  return { items, draft, error: result.message };
}

function without(errors: ProjectFormErrors, field: ProjectFormField): ProjectFormErrors {
  return Object.fromEntries(Object.entries(errors).filter(([key]) => key !== field)) as ProjectFormErrors;
}

export function useCreateProjectForm() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [initial] = useState(() => initialProjectForm());
  const [values, setValues] = useState<ProjectFormValues>(initial);
  const [skillDraft, setSkillDraft] = useState('');
  const [deliverableDraft, setDeliverableDraft] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [serverErrors, setServerErrors] = useState<ProjectFormErrors>({});
  const [draftErrors, setDraftErrors] = useState<ProjectFormErrors>({});

  const mutation = useMutation({
    mutationFn: (input: CreateProjectInput) => companyApi.createProject(input),
    onSuccess: async (project) => {
      toast.success('Project published');
      await Promise.all([qk.company, qk.projects].map((queryKey) => queryClient.invalidateQueries({ queryKey })));
      navigate(`/company/projects/${encodeURIComponent(project.id)}`, { replace: true });
    },
    onError: (error) => {
      const fieldErrors = isApiError(error) ? serverProjectErrors(error.details) : {};
      const invalid = firstInvalidField(fieldErrors);
      if (!invalid) {
        toast.error(errorMessage(error));
        return;
      }
      setServerErrors(fieldErrors);
      focusField(invalid, values);
      toast.error('Please fix the highlighted fields');
    },
  });

  const errors: ProjectFormErrors = {
    ...serverErrors,
    ...(submitted ? validateProjectForm(values) : {}),
    ...draftErrors,
  };

  const update = <K extends keyof ProjectFormValues>(field: K, value: ProjectFormValues[K]) => {
    setValues((current) => ({ ...current, [field]: value }));
    setServerErrors((current) => without(current, ERROR_FIELD[field]));
    setDraftErrors((current) => without(current, ERROR_FIELD[field]));
  };

  const changeSkillDraft = (draft: string) => {
    setSkillDraft(draft);
    setDraftErrors((current) => without(current, 'skills'));
  };

  const changeDeliverableDraft = (draft: string) => {
    setDeliverableDraft(draft);
    setDraftErrors((current) => without(current, 'deliverables'));
  };

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (mutation.isPending) return;
    const skills = commitDraft(values.skills, skillDraft, SKILL_RULES);
    const deliverables = commitDraft(values.deliverables, deliverableDraft, DELIVERABLE_RULES);
    const next: ProjectFormValues = { ...values, skills: skills.items, deliverables: deliverables.items };
    setValues(next);
    setSkillDraft(skills.draft);
    setDeliverableDraft(deliverables.draft);
    setSubmitted(true);
    setServerErrors({});
    const pending: ProjectFormErrors = {
      ...(skills.error ? { skills: skills.error } : {}),
      ...(deliverables.error ? { deliverables: deliverables.error } : {}),
    };
    setDraftErrors(pending);
    const invalid = firstInvalidField({ ...validateProjectForm(next), ...pending });
    if (invalid) {
      focusField(invalid, next);
      return;
    }
    mutation.mutate(toCreateProjectInput(next));
  };

  const isDirty = isProjectFormDirty(values, initial) || skillDraft.trim() !== '' || deliverableDraft.trim() !== '';

  return {
    values,
    errors,
    skillDraft,
    setSkillDraft: changeSkillDraft,
    deliverableDraft,
    setDeliverableDraft: changeDeliverableDraft,
    update,
    submit,
    isDirty,
    isPublishing: mutation.isPending,
  };
}
