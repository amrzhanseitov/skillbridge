import { useQuery } from '@tanstack/react-query';
import { History } from 'lucide-react';
import { applicationsApi } from '../../api/endpoints';
import { qk } from '../../api/queryKeys';
import { useAuth } from '../../auth/useAuth';
import { Button } from '../../components/ui/Button';
import { Modal } from '../../components/ui/Modal';
import { EmptyState, ErrorState } from '../../components/ui/PageState';
import { TimelineList } from './TimelineList';

export interface TimelineModalProps {
  readonly applicationId: string;
  /** Shown under the modal title, e.g. the project title. */
  readonly title: string;
  readonly open: boolean;
  readonly onClose: () => void;
}

/** The application's activity timeline (GET /api/applications/:id/events), fetched only while the modal is open. */
export function TimelineModal({ applicationId, title, open, onClose }: TimelineModalProps) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Activity"
      description={title}
      footer={
        <Button variant="secondary" size="md" onClick={onClose}>
          Close
        </Button>
      }
    >
      {open && <TimelineBody applicationId={applicationId} />}
    </Modal>
  );
}

function TimelineBody({ applicationId }: { readonly applicationId: string }) {
  const { user } = useAuth();
  const query = useQuery({ queryKey: qk.events(applicationId), queryFn: () => applicationsApi.events(applicationId) });

  if (query.isPending) return <TimelineSkeleton />;
  if (query.isError) {
    return (
      <ErrorState
        error={query.error}
        title="We could not load the activity"
        onRetry={() => void query.refetch()}
        className="min-h-0 py-8"
      />
    );
  }
  if (query.data.length === 0) {
    return (
      <EmptyState
        icon={<History className="size-6" aria-hidden />}
        title="No activity yet"
        description="Every step of this application (accepted, submitted, reviewed and so on) will appear here."
        className="py-8"
      />
    );
  }
  return <TimelineList events={query.data} viewerRole={user?.role ?? null} />;
}

function TimelineSkeleton() {
  return (
    <div role="status" aria-label="Loading activity" className="flex animate-pulse flex-col gap-6">
      {[0, 1, 2].map((row) => (
        <div key={row} className="flex gap-3.5">
          <span className="size-8 shrink-0 rounded-full bg-subtle" />
          <div className="flex flex-1 flex-col gap-2 pt-2">
            <span className="h-3.5 w-40 rounded bg-subtle" />
            <span className="h-3 w-56 max-w-full rounded bg-subtle" />
          </div>
        </div>
      ))}
    </div>
  );
}
