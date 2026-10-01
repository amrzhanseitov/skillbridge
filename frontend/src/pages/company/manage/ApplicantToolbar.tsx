import { useId } from 'react';
import { useSearchParams } from 'react-router';
import { SegmentedControl } from '../../../components/ui/SegmentedControl';
import { APPLICANT_SORT_OPTIONS, readApplicantView, writeApplicantView, type ApplicantView } from './applicantView';

/** The applicant list view, stored in the URL so reload and shared links keep it. */
export function useApplicantView(): readonly [ApplicantView, (view: ApplicantView) => void] {
  const [params, setParams] = useSearchParams();
  const view = readApplicantView(params);
  const setView = (next: ApplicantView) =>
    setParams(writeApplicantView(params, next), { replace: true, preventScrollReset: true });
  return [view, setView] as const;
}

interface ApplicantToolbarProps {
  readonly view: ApplicantView;
  readonly onChange: (view: ApplicantView) => void;
}

/** "Best match / Newest / Highest rated" and "Verified only"; groups keep their order, cards sort inside them. */
export function ApplicantToolbar({ view, onChange }: ApplicantToolbarProps) {
  const checkboxId = useId();
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 rounded-xl border border-line bg-white px-4 py-3 shadow-card">
      <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-2">
        <span className="text-13 font-semibold text-muted">Sort applicants</span>
        <SegmentedControl
          label="Sort applicants"
          options={APPLICANT_SORT_OPTIONS}
          value={view.sort}
          onChange={(sort) => onChange({ ...view, sort })}
          size="sm"
        />
      </div>
      <div className="flex items-center gap-2.5">
        <input
          id={checkboxId}
          type="checkbox"
          checked={view.verifiedOnly}
          onChange={(event) => onChange({ ...view, verifiedOnly: event.target.checked })}
          className="size-4 cursor-pointer accent-navy"
        />
        <label htmlFor={checkboxId} className="cursor-pointer text-14 font-medium text-ink">
          Verified only
        </label>
      </div>
    </div>
  );
}
