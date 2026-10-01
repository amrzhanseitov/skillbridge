import { Ellipsis, LogOut } from 'lucide-react';
import type { MyApplication } from '../../api/types';
import { Button, ButtonLink } from '../../components/ui/Button';
import { Popover } from '../../components/ui/Popover';
import { MessageButton } from '../messages/widgets';
import { activeChangeRequest, hasConversation, mayGreet, threadHasMessages } from './rowState';
import { useGreetThreads } from './useGreetThreads';

export type RowDialog = 'withdraw' | 'submit' | 'view' | 'leave';

type OpenDialog = (dialog: RowDialog, application: MyApplication) => void;

interface RowActionsProps {
  readonly application: MyApplication;
  /** The row title's id, so each action button reads "Withdraw, <project title>" to screen readers. */
  readonly describedBy: string;
  readonly onOpenDialog: OpenDialog;
}

/** The row's next step (outline button), its conversation and, while the work is in progress, "More actions". */
export function RowActions({ application, describedBy, onOpenDialog }: RowActionsProps) {
  return (
    <div className="flex items-center gap-2 max-sm:w-full max-sm:flex-wrap">
      <PrimaryAction application={application} describedBy={describedBy} onOpenDialog={onOpenDialog} />
      {hasConversation(application) && <RowMessageButton application={application} />}
      {application.status === 'in_progress' && <MoreActions application={application} onOpenDialog={onOpenDialog} />}
    </div>
  );
}

function PrimaryAction({ application, describedBy, onOpenDialog }: RowActionsProps) {
  // Full width on phones so every stacked row ends with the same button line.
  const common = { variant: 'outline', size: 'sm', className: 'max-sm:flex-1', 'aria-describedby': describedBy } as const;
  const open = (dialog: RowDialog) => () => onOpenDialog(dialog, application);
  switch (application.status) {
    case 'applied':
      return (
        <Button {...common} onClick={open('withdraw')}>
          Withdraw
        </Button>
      );
    case 'in_progress':
      return (
        <Button {...common} onClick={open('submit')}>
          {activeChangeRequest(application) ? 'Resubmit' : 'Submit Deliverables'}
        </Button>
      );
    case 'submitted':
      return (
        <Button {...common} onClick={open('view')}>
          View Submission
        </Button>
      );
    case 'completed':
      return (
        <ButtonLink {...common} to="/passport">
          View Passport
        </ButtonLink>
      );
    case 'declined':
    case 'withdrawn':
      return (
        <ButtonLink {...common} to={`/projects/${application.project.id}`}>
          View Project
        </ButtonLink>
      );
  }
}

/**
 * Work that started from an invitation and has no messages yet shows "Say hi to {Company}"; every other row gets
 * the icon-only MessageButton (T3) with its unread dot. The page holds the list back until the thread list settles,
 * so a greeting row renders its final control straight away (the icon one if the thread list failed).
 */
function RowMessageButton({ application }: { readonly application: MyApplication }) {
  const companyName = application.project.company.name;
  const greet = mayGreet(application);
  const threads = useGreetThreads(greet);
  if (greet && threads.isSuccess && !threadHasMessages(threads.data, application.id)) {
    return <MessageButton applicationId={application.id} counterpartName={companyName} label={`Say hi to ${companyName}`} />;
  }
  return <MessageButton applicationId={application.id} counterpartName={companyName} variant="icon" />;
}

interface MoreActionsProps {
  readonly application: MyApplication;
  readonly onOpenDialog: OpenDialog;
}

/** Kebab menu with the secondary "Leave project" action (in progress only). */
function MoreActions({ application, onOpenDialog }: MoreActionsProps) {
  return (
    <Popover
      label="More actions"
      align="end"
      panelClassName="w-[200px] p-1.5"
      trigger={(props) => (
        <button
          type="button"
          {...props}
          aria-label={`More actions for ${application.project.title}`}
          className="inline-flex size-8 shrink-0 items-center justify-center rounded-md border border-line bg-white text-body transition-colors hover:bg-subtle hover:text-navy aria-expanded:bg-subtle aria-expanded:text-navy"
        >
          <Ellipsis className="size-4 shrink-0" aria-hidden />
        </button>
      )}
    >
      {(close) => (
        <button
          type="button"
          onClick={() => {
            close();
            onOpenDialog('leave', application);
          }}
          className="flex w-full items-center gap-2.5 rounded-md px-3 py-2 text-left text-14 font-medium text-danger-ink hover:bg-danger-bg focus-visible:bg-danger-bg"
        >
          <LogOut size={16} nonScalingStroke aria-hidden />
          Leave project
        </button>
      )}
    </Popover>
  );
}
