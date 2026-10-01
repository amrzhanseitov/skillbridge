import { CalendarPlus } from 'lucide-react';
import { useState } from 'react';
import { Button, type ButtonSize, type ButtonVariant } from '../../../components/ui/Button';
import { formatDate } from '../../../lib/format';
import { DeadlineModal } from './DeadlineModal';
import { useUpdateListing } from './useUpdateListing';

interface ExtendDeadlineButtonProps {
  readonly project: { readonly id: string; readonly title: string; readonly deadline: string };
  readonly variant?: ButtonVariant;
  readonly size?: ButtonSize;
  readonly className?: string;
}

/** "Extend deadline": moves the application deadline of a listing to a later day (PATCH deadline). */
export function ExtendDeadlineButton({ project, variant = 'secondary', size = 'md', className }: ExtendDeadlineButtonProps) {
  const [open, setOpen] = useState(false);
  const mutation = useUpdateListing(project.id, {
    successMessage: (updated) => `Deadline moved to ${formatDate(updated.deadline)}`,
    onSuccess: () => setOpen(false),
  });
  return (
    <>
      <Button
        variant={variant}
        size={size}
        className={className}
        onClick={() => setOpen(true)}
        aria-label={`Extend deadline of ${project.title}`}
        icon={<CalendarPlus strokeWidth={2} nonScalingStroke className={size === 'xs' ? 'size-3.5' : 'size-4'} aria-hidden />}
      >
        Extend deadline
      </Button>
      {open && (
        <DeadlineModal
          title="Extend the deadline"
          description={<>Students can apply to “{project.title}” until the new date.</>}
          confirmLabel="Save deadline"
          currentDeadline={project.deadline}
          busy={mutation.isPending}
          onConfirm={(deadline) => mutation.mutate({ deadline })}
          onClose={() => setOpen(false)}
        />
      )}
    </>
  );
}
