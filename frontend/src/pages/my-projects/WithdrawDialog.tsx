import { useMutation } from '@tanstack/react-query';
import { toast } from 'sonner';
import { errorMessage } from '../../api/client';
import { applicationsApi } from '../../api/endpoints';
import type { MyApplication } from '../../api/types';
import { Button } from '../../components/ui/Button';
import { Modal } from '../../components/ui/Modal';
import { ProjectSummaryLine } from './ProjectSummaryLine';
import { useRefreshAfterApplicationChange } from './useRefreshAfterApplicationChange';

interface WithdrawDialogProps {
  readonly application: MyApplication;
  readonly onClose: () => void;
}

export function WithdrawDialog({ application, onClose }: WithdrawDialogProps) {
  const refresh = useRefreshAfterApplicationChange();
  const mutation = useMutation({
    mutationFn: () => applicationsApi.withdraw(application.id),
    onSuccess: async () => {
      await refresh();
      toast.success('Application withdrawn', { description: application.project.title });
      onClose();
    },
    onError: (error) => {
      toast.error(errorMessage(error));
    },
  });

  return (
    <Modal
      open
      onClose={onClose}
      size="sm"
      busy={mutation.isPending}
      title="Withdraw your application?"
      description="You can apply again while the project is open."
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={mutation.isPending}>
            Cancel
          </Button>
          <Button variant="danger" loading={mutation.isPending} onClick={() => mutation.mutate()}>
            Withdraw
          </Button>
        </>
      }
    >
      <ProjectSummaryLine project={application.project} />
    </Modal>
  );
}
