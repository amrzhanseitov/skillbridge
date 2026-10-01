import type { CompanyApplicant } from '../../../api/types';
import { COMPARE_MAX } from '../../../lib/limits';

/**
 * Which applicants the company ticked for "Compare" on one project's manage page (pure, unit-tested). The selection
 * belongs to a project, so moving to another project starts empty.
 */

export interface CompareSelection {
  readonly projectId: string;
  /** Application ids in the order they were ticked (the column order of the comparison). */
  readonly ids: readonly string[];
  /** Friendly note after a refused tick (the cap); cleared by the next change. */
  readonly hint: string | null;
}

export interface CompareToggle {
  readonly id: string;
  /** The student's name, for the hint. */
  readonly name: string;
  readonly selected: boolean;
}

/** New applications and work in progress can be compared; other groups have nothing left to decide. */
export function isComparable(applicant: Pick<CompanyApplicant, 'status'>): boolean {
  return applicant.status === 'applied' || applicant.status === 'in_progress';
}

export function emptySelection(projectId: string): CompareSelection {
  return { projectId, ids: [], hint: null };
}

function firstName(name: string): string {
  return name.trim().split(/\s+/)[0] || name;
}

/**
 * Ticks or unticks one applicant. `available` holds the ids that can still be compared, so applicants that left the
 * comparable groups (e.g. declined from the modal) never count against the cap of COMPARE_MAX.
 */
export function toggleCompare(selection: CompareSelection, toggle: CompareToggle, available: ReadonlySet<string>): CompareSelection {
  const ids = selection.ids.filter((id) => available.has(id) && id !== toggle.id);
  if (!toggle.selected) return { ...selection, ids, hint: null };
  if (ids.length >= COMPARE_MAX) {
    const hint = `You can compare up to ${COMPARE_MAX} applicants at a time. Unselect one to add ${firstName(toggle.name)}.`;
    return { ...selection, ids, hint };
  }
  return { ...selection, ids: [...ids, toggle.id], hint: null };
}

/** The selected applicants that can still be compared, in selection order. */
export function selectedApplicants<T extends CompanyApplicant>(applicants: readonly T[], ids: readonly string[]): readonly T[] {
  return ids.flatMap((id) => applicants.filter((applicant) => applicant.id === id && isComparable(applicant)));
}
