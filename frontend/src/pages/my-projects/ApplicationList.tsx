import { Award, Briefcase, FolderOpen, Inbox } from 'lucide-react';
import type { ReactNode } from 'react';
import type { MyApplication, MyApplicationsTab } from '../../api/types';
import { ButtonLink } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { EmptyState, ErrorState } from '../../components/ui/PageState';
import { ApplicationRow, ApplicationRowSkeleton, type RowDialog } from './ApplicationRow';

interface EmptyCopy {
  readonly icon: ReactNode;
  readonly title: string;
  readonly description: string;
}

const ICON_CLASS = 'size-6';

const EMPTY_COPY: Record<MyApplicationsTab, EmptyCopy> = {
  all: {
    icon: <FolderOpen className={ICON_CLASS} aria-hidden />,
    title: "You haven't applied to any projects yet",
    description: 'Browse real micro-projects from verified companies and apply to start building your Skill Passport.',
  },
  active: {
    icon: <Briefcase className={ICON_CLASS} aria-hidden />,
    title: 'No active projects right now',
    description: 'Applications waiting for a decision and projects you are working on show up here.',
  },
  submitted: {
    icon: <Inbox className={ICON_CLASS} aria-hidden />,
    title: 'Nothing is waiting for review',
    description: 'Deliverables you submit stay here until the company reviews them.',
  },
  completed: {
    icon: <Award className={ICON_CLASS} aria-hidden />,
    title: 'No completed projects yet — finish one to earn verified skills',
    description: 'Every reviewed project adds verified skills and company feedback to your Skill Passport.',
  },
};

const SKELETON_ROWS = [0, 1, 2, 3] as const;

interface ApplicationListProps {
  readonly tab: MyApplicationsTab;
  readonly applications: readonly MyApplication[] | undefined;
  readonly isPending: boolean;
  readonly error: unknown;
  readonly onRetry: () => void;
  readonly onOpenDialog: (dialog: RowDialog, application: MyApplication) => void;
}

/** The white list card (Figma: 24px padding incl. the 1px border, radius 12) in its loading/error/empty/data states. */
export function ApplicationList({ tab, applications, isPending, error, onRetry, onOpenDialog }: ApplicationListProps) {
  return (
    <Card className="px-4 py-2 sm:p-[23px]" aria-busy={isPending || undefined}>
      <ListContent
        tab={tab}
        applications={applications}
        isPending={isPending}
        error={error}
        onRetry={onRetry}
        onOpenDialog={onOpenDialog}
      />
    </Card>
  );
}

function ListContent({ tab, applications, isPending, error, onRetry, onOpenDialog }: ApplicationListProps) {
  if (isPending) {
    return (
      <>
        <p role="status" className="sr-only">
          Loading your projects
        </p>
        <ul>
          {SKELETON_ROWS.map((key) => (
            <ApplicationRowSkeleton key={key} />
          ))}
        </ul>
      </>
    );
  }
  // A failed background refetch keeps showing the last good data; only a failed first load shows the error.
  if (!applications) {
    return <ErrorState error={error} title="We could not load your projects" onRetry={onRetry} />;
  }
  if (applications.length === 0) {
    const copy = EMPTY_COPY[tab];
    return (
      <EmptyState
        icon={copy.icon}
        title={copy.title}
        description={copy.description}
        action={
          <ButtonLink to="/projects" variant="primary" size="md">
            Browse projects
          </ButtonLink>
        }
      />
    );
  }
  return (
    <ul aria-label="Your applications">
      {applications.map((application) => (
        <ApplicationRow key={application.id} application={application} onOpenDialog={onOpenDialog} />
      ))}
    </ul>
  );
}
