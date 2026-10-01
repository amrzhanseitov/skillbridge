import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { FolderPlus, Info } from 'lucide-react';
import { useId, useState, type FormEvent, type ReactNode } from 'react';
import { toast } from 'sonner';
import { errorMessage, isApiError } from '../../api/client';
import { companyApi, invitationsApi } from '../../api/endpoints';
import { invalidateGroup, qk } from '../../api/queryKeys';
import type { InvitationQuota } from '../../api/types';
import { Button, ButtonLink } from '../../components/ui/Button';
import { Field, Select, TextArea } from '../../components/ui/FormControls';
import { Modal } from '../../components/ui/Modal';
import { EmptyState, ErrorState, Spinner } from '../../components/ui/PageState';
import { cn } from '../../lib/cn';
import { INVITE_MESSAGE_MAX } from '../../lib/limits';
import { defaultInviteMessage, initialProject, type InviteOption, inviteOptions, quotaLine, quotaReached } from './invitationCopy';

export interface InviteStudent {
  readonly id: string;
  readonly fullName: string;
}

interface InviteModalProps {
  readonly student: InviteStudent;
  readonly defaultProjectId?: string;
  readonly onClose: () => void;
}

/** The counter turns amber from this length on. */
const COUNTER_WARNING_AT = 900;

function optionLabel(option: InviteOption): string {
  return option.unavailable ? `${option.title} (${option.unavailable})` : option.title;
}

interface InviteFormProps extends InviteModalProps {
  readonly options: readonly InviteOption[];
  readonly quota: InvitationQuota;
}

function QuotaNote({ quota }: { readonly quota: InvitationQuota }) {
  const reached = quotaReached(quota);
  return (
    <div className="flex flex-col gap-1">
      <p className={cn('text-13 font-medium tabular-nums', reached ? 'text-warning-ink' : 'text-body')}>{quotaLine(quota)}</p>
      {reached && (
        <p className="text-12 leading-[1.5] text-warning-ink">
          You've reached your limit. Wait for replies or cancel a pending invitation to send a new one.
        </p>
      )}
    </div>
  );
}

function useSendInvitation(student: InviteStudent, onSent: () => void) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ projectId, message }: { projectId: string; message: string }) =>
      invitationsApi.invite(projectId, { studentId: student.id, message }),
    onSuccess: async () => {
      toast.success(`Invitation sent to ${student.fullName}`);
      onSent();
      await invalidateGroup(queryClient, 'invitation');
    },
    onError: async (error) => {
      // A 409 (already invited, quota, listing closed) changes what the modal should offer: refresh it.
      if (isApiError(error) && error.status === 409) await invalidateGroup(queryClient, 'invitation');
    },
  });
}

interface ProjectFieldProps {
  readonly id: string;
  readonly options: readonly InviteOption[];
  readonly value: string;
  readonly studentName: string;
  readonly disabled: boolean;
  readonly onChange: (projectId: string) => void;
}

function ProjectField({ id, options, value, studentName, disabled, onChange }: ProjectFieldProps) {
  const hint = value === '' ? `None of your open projects is available for ${studentName}.` : undefined;
  return (
    <Field label="Project" htmlFor={id} hint={hint}>
      <Select id={id} value={value} onChange={(event) => onChange(event.target.value)} disabled={disabled}>
        {value === '' && <option value="">No project available</option>}
        {options.map((option) => (
          <option key={option.id} value={option.id} disabled={option.unavailable !== null}>
            {optionLabel(option)}
          </option>
        ))}
      </Select>
    </Field>
  );
}

interface MessageFieldProps {
  readonly id: string;
  readonly value: string;
  readonly error: string | undefined;
  readonly disabled: boolean;
  readonly onChange: (message: string) => void;
}

function MessageField({ id, value, error, disabled, onChange }: MessageFieldProps) {
  const counterId = `${id}-counter`;
  return (
    <Field
      label="Message"
      htmlFor={id}
      error={error}
      aside={
        <span id={counterId} className={cn('text-12 tabular-nums', value.length >= COUNTER_WARNING_AT ? 'text-warning-ink' : 'text-muted')}>
          {value.length} / {INVITE_MESSAGE_MAX}
        </span>
      }
    >
      <TextArea
        id={id}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        maxLength={INVITE_MESSAGE_MAX}
        rows={5}
        invalid={Boolean(error)}
        aria-describedby={cn(error && `${id}-error`, counterId)}
        disabled={disabled}
      />
    </Field>
  );
}

function FormNotes({ quota, formError }: { readonly quota: InvitationQuota; readonly formError: string | null }) {
  return (
    <>
      <QuotaNote quota={quota} />
      <p className="flex items-start gap-2 rounded-lg bg-info-bg px-3.5 py-2.5 text-13 leading-[1.5] text-info-ink">
        <Info size={16} nonScalingStroke className="mt-0.5 size-4 shrink-0" aria-hidden />
        <span>If they accept, the project starts immediately.</span>
      </p>
      {formError && (
        <p role="alert" className="rounded-lg bg-danger-bg px-3.5 py-2.5 text-13 font-medium text-danger-ink">
          {formError}
        </p>
      )}
    </>
  );
}

function InviteForm({ student, defaultProjectId, onClose, options, quota }: InviteFormProps) {
  const ids = { form: useId(), project: useId(), message: useId() };
  const [chosen, setChosen] = useState<string | null>(null);
  const [message, setMessage] = useState(() => defaultInviteMessage(student.fullName));
  const [clientError, setClientError] = useState<string | undefined>(undefined);
  const send = useSendInvitation(student, onClose);
  // A choice that became unavailable (e.g. after a 409 refreshed the options) falls back to the first open one.
  const chosenIsAvailable = options.some((option) => option.id === chosen && option.unavailable === null);
  const projectId = chosen !== null && chosenIsAvailable ? chosen : initialProject(options, defaultProjectId);
  const serverError = send.error;
  const fieldError = clientError ?? (isApiError(serverError) ? serverError.fieldError('message') : undefined);
  const formError = serverError && !fieldError ? errorMessage(serverError) : null;

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const text = message.trim();
    if (text.length > INVITE_MESSAGE_MAX) {
      setClientError(`Please keep it under ${INVITE_MESSAGE_MAX} characters.`);
      return;
    }
    setClientError(undefined);
    send.mutate({ projectId, message: text });
  };

  const footer = (
    <>
      <Button variant="secondary" size="lg" onClick={onClose} disabled={send.isPending}>
        Cancel
      </Button>
      <Button type="submit" form={ids.form} size="lg" loading={send.isPending} disabled={projectId === '' || quotaReached(quota)}>
        Send invitation
      </Button>
    </>
  );
  return (
    <Modal open onClose={onClose} busy={send.isPending} title={`Invite ${student.fullName}`} description="Pick one of your open projects and add a personal note." footer={footer}>
      <form id={ids.form} onSubmit={submit} noValidate className="flex flex-col gap-5">
        <ProjectField id={ids.project} options={options} value={projectId} studentName={student.fullName} disabled={send.isPending} onChange={setChosen} />
        <MessageField id={ids.message} value={message} error={fieldError} disabled={send.isPending} onChange={setMessage} />
        <FormNotes quota={quota} formError={formError} />
      </form>
    </Modal>
  );
}

function StatusModal({ title, onClose, children }: { readonly title: string; readonly onClose: () => void; readonly children: ReactNode }) {
  return (
    <Modal open onClose={onClose} title={title}>
      {children}
    </Modal>
  );
}

/** Company InviteModal: open projects only (unavailable ones disabled with the reason), message, quota. */
export function InviteModal({ student, defaultProjectId, onClose }: InviteModalProps) {
  const title = `Invite ${student.fullName}`;
  const projects = useQuery({ queryKey: qk.companyProjects, queryFn: companyApi.projects });
  const list = useQuery({
    queryKey: qk.companyInvitations({ studentId: student.id }),
    queryFn: () => invitationsApi.companyList({ studentId: student.id }),
  });

  if (projects.isPending || list.isPending) {
    return (
      <StatusModal title={title} onClose={onClose}>
        <div className="flex justify-center py-10">
          <Spinner label="Loading your projects" />
        </div>
      </StatusModal>
    );
  }
  if (projects.isError || list.isError) {
    const retry = () => void Promise.all([projects.refetch(), list.refetch()]);
    return (
      <StatusModal title={title} onClose={onClose}>
        <ErrorState error={projects.error ?? list.error} title="We could not load your projects" onRetry={retry} className="min-h-0 py-6" />
      </StatusModal>
    );
  }
  const options = inviteOptions(projects.data, list.data.unavailableProjects);
  if (options.length === 0) {
    return (
      <StatusModal title={title} onClose={onClose}>
        <EmptyState
          icon={<FolderPlus strokeWidth={2} nonScalingStroke className="size-6" aria-hidden />}
          title="You have no open projects"
          description={`Publish a project first, then invite ${student.fullName} to it.`}
          action={
            <ButtonLink to="/company/projects/new" size="md">
              Create a project
            </ButtonLink>
          }
          className="py-6"
        />
      </StatusModal>
    );
  }
  return (
    <InviteForm student={student} defaultProjectId={defaultProjectId} onClose={onClose} options={options} quota={list.data.quota} />
  );
}
