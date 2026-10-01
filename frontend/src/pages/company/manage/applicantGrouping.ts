import type { ApplicationStatus, CompanyApplicant } from '../../../api/types';

export interface ApplicantGroup<T extends CompanyApplicant = CompanyApplicant> {
  readonly status: ApplicationStatus;
  readonly title: string;
  readonly applicants: readonly T[];
}

/** Section order on the manage page: what needs the company's attention first. */
export const APPLICANT_GROUP_ORDER: ReadonlyArray<{ readonly status: ApplicationStatus; readonly title: string }> = [
  { status: 'submitted', title: 'Needs review' },
  { status: 'applied', title: 'New applications' },
  { status: 'in_progress', title: 'In progress' },
  { status: 'completed', title: 'Completed' },
  { status: 'declined', title: 'Declined' },
  /** Students who left the work after it started (withdrawn with `acceptedAt`). */
  { status: 'withdrawn', title: 'Left' },
];

/** Withdrawn applications are only shown when the work had started ("Left"). */
function isListed(applicant: CompanyApplicant): boolean {
  return applicant.status !== 'withdrawn' || applicant.acceptedAt !== null;
}

/** Groups applicants by status (keeping the given order inside each group) and drops empty groups. */
export function groupApplicants<T extends CompanyApplicant>(applicants: readonly T[]): readonly ApplicantGroup<T>[] {
  return APPLICANT_GROUP_ORDER.map(({ status, title }) => ({
    status,
    title,
    applicants: applicants.filter((applicant) => applicant.status === status && isListed(applicant)),
  })).filter((group) => group.applicants.length > 0);
}

export interface ApplicantCounts {
  readonly total: number;
  readonly pending: number;
  readonly working: number;
  readonly awaitingReview: number;
  readonly completed: number;
  /** Average rating of completed reviews (one decimal), null when there are none. */
  readonly averageRating: number | null;
}

export function countApplicants(applicants: readonly CompanyApplicant[]): ApplicantCounts {
  const visible = applicants.filter((applicant) => applicant.status !== 'withdrawn');
  const count = (status: ApplicationStatus) => visible.filter((applicant) => applicant.status === status).length;
  const ratings = visible.flatMap((applicant) => (applicant.review ? [applicant.review.rating] : []));
  const average = ratings.length ? ratings.reduce((sum, rating) => sum + rating, 0) / ratings.length : null;
  return {
    total: visible.length,
    pending: count('applied'),
    working: count('in_progress') + count('submitted'),
    awaitingReview: count('submitted'),
    completed: count('completed'),
    averageRating: average === null ? null : Math.round(average * 10) / 10,
  };
}
