import { useState } from 'react';
import type { RankedApplicant } from '../../../api/types';
import { emptySelection, isComparable, selectedApplicants, toggleCompare, type CompareSelection } from './compareSelection';

export interface CompareSelectionState {
  /** The ticked applicants that can still be compared, in the order they were ticked. */
  readonly selected: readonly RankedApplicant[];
  readonly hint: string | null;
  readonly isSelected: (applicationId: string) => boolean;
  readonly toggle: (applicant: RankedApplicant, selected: boolean) => void;
  readonly clear: () => void;
}

/**
 * Compare selection of the manage page, kept in page state (not the URL: it is a scratch pad). It belongs to
 * `projectId`, so it reads as empty as soon as the page shows another project.
 */
export function useCompareSelection(projectId: string, applicants: readonly RankedApplicant[]): CompareSelectionState {
  const [stored, setStored] = useState<CompareSelection>(() => emptySelection(projectId));
  const current = (value: CompareSelection) => (value.projectId === projectId ? value : emptySelection(projectId));
  const selection = current(stored);
  const selected = selectedApplicants(applicants, selection.ids);
  const available = new Set(applicants.filter(isComparable).map((applicant) => applicant.id));

  return {
    selected,
    hint: selection.hint,
    isSelected: (applicationId) => selected.some((applicant) => applicant.id === applicationId),
    toggle: (applicant, isOn) =>
      setStored((previous) =>
        toggleCompare(current(previous), { id: applicant.id, name: applicant.student.fullName, selected: isOn }, available),
      ),
    clear: () => setStored(emptySelection(projectId)),
  };
}
