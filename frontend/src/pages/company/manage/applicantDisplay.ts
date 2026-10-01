import type { CompanyApplicant, TalentSignals } from '../../../api/types';
import type { PillTone } from '../../../components/ui/Pill';
import { statusLabel } from '../../../lib/format';

/** Presentation rules of an applicant card that depend on more than the status. */

export interface ApplicantStatusView {
  readonly label: string;
  readonly tone: PillTone;
}

const STATUS_TONES: Record<CompanyApplicant['status'], PillTone> = {
  applied: 'gray',
  in_progress: 'info',
  submitted: 'warning',
  completed: 'success',
  declined: 'danger',
  withdrawn: 'gray',
};

/** "Ended" (declined after the work started) and "Left" (the student left); otherwise the company status label. */
export function applicantStatus(applicant: Pick<CompanyApplicant, 'status' | 'acceptedAt'>): ApplicantStatusView {
  const started = applicant.acceptedAt !== null;
  if (applicant.status === 'declined' && started) return { label: 'Ended', tone: 'danger' };
  if (applicant.status === 'withdrawn' && started) return { label: 'Left', tone: 'gray' };
  return { label: statusLabel(applicant.status, 'company'), tone: STATUS_TONES[applicant.status] };
}

function plural(count: number, word: string): string {
  return `${count} ${word}${count === 1 ? '' : 's'}`;
}

/** The stats line of an applicant card: ["★ 4.8", "3 verified projects", "10 h/week"]. */
export function signalsSummary(signals: TalentSignals): readonly string[] {
  const { averageRating, completedProjects } = signals.stats;
  const hours = signals.availability.weeklyHours;
  return [
    averageRating === null ? null : `★ ${averageRating.toFixed(1)}`,
    completedProjects === 0 ? 'No verified projects yet' : plural(completedProjects, 'verified project'),
    hours === null ? null : `${hours} h/week`,
  ].filter((part): part is string => part !== null);
}
