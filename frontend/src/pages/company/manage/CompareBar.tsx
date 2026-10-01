import { Columns3, Info } from 'lucide-react';
import type { RankedApplicant } from '../../../api/types';
import { Avatar } from '../../../components/ui/Avatar';
import { Button } from '../../../components/ui/Button';
import { cn } from '../../../lib/cn';
import { COMPARE_MAX } from '../../../lib/limits';

function AvatarStack({ applicants }: { readonly applicants: readonly RankedApplicant[] }) {
  return (
    <div aria-hidden className="hidden shrink-0 items-center sm:flex">
      {applicants.map((applicant, index) => (
        <Avatar
          key={applicant.id}
          name={applicant.student.fullName}
          src={applicant.student.avatarUrl}
          size={30}
          className={cn('ring-2 ring-white', index > 0 && '-ml-1.5')}
        />
      ))}
    </div>
  );
}

function noteFor(count: number): string {
  if (count < 2) return 'Select one more to compare';
  const left = COMPARE_MAX - count;
  return left > 0 ? `You can add ${left} more` : 'That’s the maximum';
}

interface CompareBarProps {
  readonly selected: readonly RankedApplicant[];
  /** Shown instead of the usual note after a refused pick (the cap). */
  readonly hint: string | null;
  readonly onCompare: () => void;
  readonly onClear: () => void;
}

/** Sticky white bar while applicants are selected: "3 selected · Compare · Clear". */
export function CompareBar({ selected, hint, onCompare, onClear }: CompareBarProps) {
  const count = selected.length;
  const note = hint ?? noteFor(count);
  return (
    <div
      role="region"
      aria-label="Compare selection"
      className="sticky bottom-4 z-20 flex flex-col gap-3 rounded-xl border border-line bg-white px-4 py-3 shadow-popover sm:flex-row sm:items-center sm:justify-between sm:gap-4 sm:px-5"
    >
      <div className="flex min-w-0 flex-1 items-center gap-3">
        <AvatarStack applicants={selected} />
        <div className="flex min-w-0 flex-col gap-0.5">
          <p className="text-14 font-bold text-navy tabular-nums">{count} selected</p>
          <p role="status" className={cn('flex items-start gap-1.5 text-12 leading-[1.4]', hint ? 'text-info-ink' : 'text-muted')}>
            {hint && <Info strokeWidth={2} nonScalingStroke className="mt-px size-3.5 shrink-0" aria-hidden />}
            <span>{note}</span>
          </p>
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        <Button
          size="sm"
          className="flex-1 sm:flex-none"
          onClick={onCompare}
          disabled={count < 2}
          icon={<Columns3 strokeWidth={2} nonScalingStroke className="size-4" aria-hidden />}
        >
          Compare
        </Button>
        <Button variant="ghost" size="sm" onClick={onClear}>
          Clear
        </Button>
      </div>
    </div>
  );
}
