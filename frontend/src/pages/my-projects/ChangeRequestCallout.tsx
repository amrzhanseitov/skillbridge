import { TriangleAlert } from 'lucide-react';
import { PlainText } from '../../components/ui/PlainText';

interface ChangeRequestCalloutProps {
  readonly companyName: string;
  readonly note: string;
}

/** Warning callout at the top of the resubmit dialog: what the company asked to improve (plain text). */
export function ChangeRequestCallout({ companyName, note }: ChangeRequestCalloutProps) {
  return (
    <div className="flex gap-3 rounded-lg border border-warning/40 bg-warning-bg px-4 py-3">
      <TriangleAlert size={18} nonScalingStroke className="mt-px shrink-0 text-warning-ink" aria-hidden />
      <div className="flex min-w-0 flex-col gap-1">
        <p className="text-14 leading-[17px] font-semibold text-warning-ink">{companyName} asked for changes</p>
        <PlainText as="p" text={note} className="text-14 leading-[1.5] text-ink" />
        <p className="text-13 leading-[1.5] text-warning-ink">Update your work, then resubmit the link for review.</p>
      </div>
    </div>
  );
}
