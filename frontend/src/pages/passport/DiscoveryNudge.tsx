import { Radar, X } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { errorMessage } from '../../api/client';
import type { StudentVisibility } from '../../api/types';
import { Button, ButtonLink } from '../../components/ui/Button';
import { editProfilePath } from '../profile/profileLinks';
import { useUpdateVisibility } from '../profile/useVisibility';
import { dismissNudge, isNudgeDismissed } from './nudgeStorage';

interface DiscoveryNudgeProps {
  readonly studentId: string;
  readonly visibility: StudentVisibility;
  readonly hasVerifiedSkills: boolean;
}

/**
 * Owner only, once: "Your passport has verified skills. Let companies find you?" while the student is not
 * discoverable. "Turn on" opts in right away (a private profile goes to the settings instead); × hides it for good.
 */
export function DiscoveryNudge({ studentId, visibility, hasVerifiedSkills }: DiscoveryNudgeProps) {
  const [dismissed, setDismissed] = useState(() => isNudgeDismissed(studentId));
  const update = useUpdateVisibility();
  if (!hasVerifiedSkills || visibility.discoverable || dismissed) return null;

  const dismiss = () => {
    dismissNudge(studentId);
    setDismissed(true);
  };
  const turnOn = () =>
    update.mutate(
      { discoverable: true },
      {
        onSuccess: () => toast.success('Companies can now find you and invite you to projects'),
        onError: (error) => toast.error(errorMessage(error)),
      },
    );

  return (
    <section
      aria-label="Let companies find you"
      className="flex flex-col gap-4 rounded-xl border border-info/20 bg-info-bg p-4 sm:flex-row sm:items-center sm:gap-5 sm:p-5"
    >
      <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-white text-info-ink ring-1 ring-info/20">
        <Radar nonScalingStroke className="size-5" aria-hidden />
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <p className="text-15 font-bold text-navy">Your passport has verified skills. Let companies find you?</p>
        <p className="text-13 leading-[1.5] text-body">
          Anyone with a company account can find you and invite you to projects — never your email.
        </p>
      </div>
      <div className="flex items-center gap-2 self-start sm:self-auto">
        {visibility.profileVisibility === 'private' ? (
          <ButtonLink to={editProfilePath('visibility')} size="sm">
            Turn on
          </ButtonLink>
        ) : (
          <Button size="sm" loading={update.isPending} onClick={turnOn}>
            Turn on
          </Button>
        )}
        <Button variant="ghost" size="sm" onClick={dismiss} aria-label="Dismiss" className="px-2">
          <X nonScalingStroke className="size-4" aria-hidden />
        </Button>
      </div>
    </section>
  );
}
