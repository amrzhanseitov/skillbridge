import type { RankedApplicant } from '../../../api/types';
import type { SegmentOption } from '../../../components/ui/SegmentedControl';

/**
 * How the company views the applicant list: `?sort=match|newest|rating&verified=1`. Sorting only ever happens within
 * a status group and is stable, so ties (and the default "newest") keep the server order.
 */

export type ApplicantSort = 'match' | 'newest' | 'rating';

export interface ApplicantView {
  readonly sort: ApplicantSort;
  readonly verifiedOnly: boolean;
}

export const DEFAULT_APPLICANT_SORT: ApplicantSort = 'newest';

export const APPLICANT_SORT_OPTIONS: readonly SegmentOption<ApplicantSort>[] = [
  { value: 'match', label: 'Best match' },
  { value: 'newest', label: 'Newest' },
  { value: 'rating', label: 'Highest rated' },
];

const SORT_PARAM = 'sort';
const VERIFIED_PARAM = 'verified';

function isApplicantSort(value: string | null): value is ApplicantSort {
  return APPLICANT_SORT_OPTIONS.some((option) => option.value === value);
}

export function readApplicantView(params: URLSearchParams): ApplicantView {
  const sort = params.get(SORT_PARAM);
  return {
    sort: isApplicantSort(sort) ? sort : DEFAULT_APPLICANT_SORT,
    verifiedOnly: params.get(VERIFIED_PARAM) === '1',
  };
}

/** A copy of `params` with the view applied; default values are left out of the URL. */
export function writeApplicantView(params: URLSearchParams, view: ApplicantView): URLSearchParams {
  const next = new URLSearchParams(params);
  if (view.sort === DEFAULT_APPLICANT_SORT) next.delete(SORT_PARAM);
  else next.set(SORT_PARAM, view.sort);
  if (view.verifiedOnly) next.set(VERIFIED_PARAM, '1');
  else next.delete(VERIFIED_PARAM);
  return next;
}

/** At least one of the project's skills is verified by a completed project (the "Verified only" filter). */
export function hasVerifiedProjectSkill(applicant: RankedApplicant): boolean {
  return applicant.signals.match?.skills.some((skill) => skill.level === 'verified') ?? false;
}

type SortKey = (applicant: RankedApplicant) => number | null;

const SORT_KEYS: Record<Exclude<ApplicantSort, 'newest'>, SortKey> = {
  match: (applicant) => applicant.signals.match?.score ?? null,
  rating: (applicant) => applicant.signals.stats.averageRating,
};

/** Highest value first, applicants without a value last; the original (server) order breaks ties. */
export function sortApplicants<T extends RankedApplicant>(applicants: readonly T[], sort: ApplicantSort): T[] {
  if (sort === 'newest') return [...applicants];
  const key = SORT_KEYS[sort];
  return applicants
    .map((applicant, index) => ({ applicant, index, value: key(applicant) }))
    .sort((a, b) => {
      if (a.value !== b.value) {
        if (a.value === null) return 1;
        if (b.value === null) return -1;
        return b.value - a.value;
      }
      return a.index - b.index;
    })
    .map((entry) => entry.applicant);
}

export function applyApplicantView<T extends RankedApplicant>(applicants: readonly T[], view: ApplicantView): T[] {
  const visible = view.verifiedOnly ? applicants.filter(hasVerifiedProjectSkill) : applicants;
  return sortApplicants(visible, view.sort);
}
