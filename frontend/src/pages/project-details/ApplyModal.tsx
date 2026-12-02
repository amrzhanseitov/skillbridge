import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useEffect, useId, useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import { errorMessage, isApiError } from '../../api/client';
import { applicationsApi } from '../../api/endpoints';
import { qk } from '../../api/queryKeys';
import type { MyApplication, ProjectDetails } from '../../api/types';
import { AiDraftButton } from '../../components/ai/AiDraftButton';
import { motivationPrompt } from '../../components/ai/assistantPrompts';
import { Button } from '../../components/ui/Button';
import { Field, TextArea } from '../../components/ui/FormControls';
import { Modal } from '../../components/ui/Modal';
import { cn } from '../../lib/cn';
import { MOTIVATION_MAX_LENGTH, motivationHint } from './applyState';

const COUNTER_WARNING_AT = 1800;

interface ApplyModalProps {
  readonly open: boolean;
  readonly onClose: () => void;
  readonly project: Pick<ProjectDetails, 'id' | 'title' | 'company'>;
}

/** Shows the new application right away; the invalidation below then refreshes everything from the API. */
function withApplication(current: ProjectDetails | undefined, application: MyApplication): ProjectDetails | undefined {
  if (!current) return current;
  return {
    ...current,
    applicantCount: current.applicantCount + 1,
    myApplication: { id: application.id, status: application.status },
  };
}

export function ApplyModal({ open, onClose, project }: ApplyModalProps) {
  const formId = useId();
  const fieldId = useId();
  const counterId = useId();
  const queryClient = useQueryClient();
  const [motivation, setMotivation] = useState('');
  const [fieldError, setFieldError] = useState<string | undefined>(undefined);
  const [formError, setFormError] = useState<string | null>(null);
  const companyName = project.company.name;

  // The native dialog focuses its first control (the close button); start in the textarea instead.
  // Child effects run first, so the shared Modal has already called showModal() here.
  useEffect(() => {
    if (open) document.getElementById(fieldId)?.focus();
  }, [open, fieldId]);

  const apply = useMutation({
    mutationFn: (text: string) => applicationsApi.apply(project.id, { motivation: text }),
    onSuccess: (application) => {
      toast.success(`Application sent to ${companyName}`);
      setMotivation('');
      onClose();
      queryClient.setQueryData<ProjectDetails>(qk.project(project.id), (current) => withApplication(current, application));
      void Promise.all([
        queryClient.invalidateQueries({ queryKey: qk.projects }),
        queryClient.invalidateQueries({ queryKey: qk.applications }),
        queryClient.invalidateQueries({ queryKey: qk.notifications }),
      ]);
    },
    onError: (error) => {
      const motivationError = isApiError(error) ? error.fieldError('motivation') : undefined;
      setFieldError(motivationError);
      setFormError(motivationError ? null : errorMessage(error));
      // e.g. already applied in another tab or the project just closed: refresh the button state.
      if (isApiError(error) && error.status === 409) void queryClient.invalidateQueries({ queryKey: qk.project(project.id) });
    },
  });

  // The draft is kept if the modal is closed by accident; errors belong to the last attempt only.
  const close = () => {
    setFieldError(undefined);
    setFormError(null);
    onClose();
  };

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const text = motivation.trim();
    if (text.length > MOTIVATION_MAX_LENGTH) {
      setFieldError(`Please keep it under ${MOTIVATION_MAX_LENGTH} characters.`);
      return;
    }
    setFieldError(undefined);
    setFormError(null);
    apply.mutate(text);
  };

  const count = motivation.length;
  return (
    <Modal
      open={open}
      onClose={close}
      busy={apply.isPending}
      title={`Apply to ${project.title}`}
      description={`${companyName} will review your application and let you know whether you're selected.`}
      footer={
        <>
          <Button variant="secondary" size="lg" onClick={close} disabled={apply.isPending}>
            Cancel
          </Button>
          <Button type="submit" form={formId} size="lg" loading={apply.isPending}>
            Submit application
          </Button>
        </>
      }
    >
      <form id={formId} onSubmit={submit} noValidate className="flex flex-col gap-4">
        <Field
          label="Why are you a great fit?"
          htmlFor={fieldId}
          error={fieldError}
          hint={motivationHint(motivation, companyName)}
          aside={
            <span
              id={counterId}
              className={cn('text-12 tabular-nums', count >= COUNTER_WARNING_AT ? 'text-warning-ink' : 'text-muted')}
            >
              {count} / {MOTIVATION_MAX_LENGTH}
            </span>
          }
        >
          <TextArea
            id={fieldId}
            value={motivation}
            onChange={(event) => setMotivation(event.target.value)}
            maxLength={MOTIVATION_MAX_LENGTH}
            rows={6}
            invalid={Boolean(fieldError)}
            aria-describedby={cn(fieldError && `${fieldId}-error`, counterId)}
            placeholder={`Tell ${companyName} about relevant experience and what you would bring to this project.`}
          />
          <AiDraftButton prompt={() => motivationPrompt(project.title, companyName)} onDraft={setMotivation} />
        </Field>
        {formError && (
          <p role="alert" className="rounded-lg bg-danger-bg px-3.5 py-2.5 text-13 font-medium text-danger-ink">
            {formError}
          </p>
        )}
      </form>
    </Modal>
  );
}
