import { Info, Pencil } from 'lucide-react';
import { Button } from '../../../components/ui/Button';

interface ProfileBannerProps {
  readonly onEdit: () => void;
}

/** Slim info banner shown while the company has no description. */
export function ProfileBanner({ onEdit }: ProfileBannerProps) {
  return (
    <div className="flex flex-col gap-3 rounded-xl border border-info/20 bg-info-bg px-5 py-3 sm:flex-row sm:items-center sm:justify-between">
      <p className="flex items-start gap-2.5 text-14 leading-[1.4] font-medium text-info-ink sm:items-center">
        <Info strokeWidth={2} nonScalingStroke className="mt-px size-[18px] shrink-0 sm:mt-0" aria-hidden />
        Complete your company profile so students know who they’re working with
      </p>
      <Button variant="secondary" size="sm" onClick={onEdit} icon={<Pencil strokeWidth={2} nonScalingStroke className="size-3.5" aria-hidden />}>
        Edit company profile
      </Button>
    </div>
  );
}
