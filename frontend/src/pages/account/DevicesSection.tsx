import { useMutation } from '@tanstack/react-query';
import { LogOut } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { errorMessage } from '../../api/client';
import { authApi } from '../../api/endpoints';
import { Button } from '../../components/ui/Button';
import { ConfirmModal } from '../../components/ui/ConfirmModal';
import { FormSection } from '../../components/ui/FormSection';
import { signedOutMessage } from './passwordChange';

/** "Devices" on /account: ends every session except this one, after a confirmation. */
export function DevicesSection() {
  const [confirming, setConfirming] = useState(false);

  const mutation = useMutation({
    mutationFn: () => authApi.logoutOthers(),
    onSuccess: ({ signedOutSessions }) => {
      setConfirming(false);
      toast.success(signedOutSessions === 0 ? 'No other device was signed in' : signedOutMessage('Done', signedOutSessions));
    },
    onError: (error) => {
      toast.error(errorMessage(error, 'Could not sign out the other devices. Please try again.'));
    },
  });

  return (
    <FormSection
      title="Devices"
      description="Signed in on a shared or lost device? End every session except the one you are using now."
    >
      <div>
        <Button variant="danger" size="lg" onClick={() => setConfirming(true)} icon={<LogOut className="size-4" aria-hidden />}>
          Sign out of other devices
        </Button>
      </div>
      {confirming && (
        <ConfirmModal
          title="Sign out of other devices?"
          description="You stay signed in here. Anyone else using your account will have to sign in again."
          confirmLabel="Sign out others"
          tone="danger"
          busy={mutation.isPending}
          onConfirm={() => mutation.mutate()}
          onClose={() => setConfirming(false)}
        />
      )}
    </FormSection>
  );
}
