import { Eye, Lock } from 'lucide-react';
import { Link } from 'react-router';
import type { Availability, ProfileVisibility, StudentProfile } from '../../api/types';
import { useAuth } from '../../auth/useAuth';
import { todayIso } from '../../lib/format';
import { InviteToProjectButton } from '../invitations/widgets';
import { ShortlistToggle } from '../talent/widgets';
import { editProfilePath } from './profileLinks';
import { openToProjectsLabel, visibleToLabel } from './visibility';

/**
 * Pieces shared by the profile and Skill Passport headers (navy band): the "Open to projects" pill, the owner's
 * "Visible to" link and the company viewer's Shortlist / Invite actions.
 */

/** Green "OPEN TO PROJECTS · 10 H/WEEK" pill (12/700 uppercase, like the passport status pill). */
export function OpenToProjectsPill({ availability }: { readonly availability: Availability }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-success-bg px-3 py-1.5 text-12 leading-[15px] font-bold whitespace-nowrap text-success-ink uppercase">
      <span aria-hidden className="size-1.5 shrink-0 rounded-full bg-success" />
      {openToProjectsLabel(availability, todayIso())}
    </span>
  );
}

/** Owner only: "Visible to: Everyone", linking to the settings in Edit profile. */
export function VisibleToLink({ visibility }: { readonly visibility: ProfileVisibility }) {
  const Icon = visibility === 'private' ? Lock : Eye;
  return (
    <Link
      to={editProfilePath('visibility')}
      className="flex items-center gap-1.5 rounded-md py-1 text-13 font-medium whitespace-nowrap text-white/80 underline-offset-4 hover:text-white hover:underline"
    >
      <Icon nonScalingStroke className="size-3.5 shrink-0" aria-hidden />
      {visibleToLabel(visibility)}
      <span className="sr-only"> (change in Edit profile)</span>
    </Link>
  );
}

/** Company viewers only: Shortlist (T1) and Invite to project (T2), white on the navy band. */
export function CompanyViewerActions({ student }: { readonly student: Pick<StudentProfile, 'id' | 'fullName'> }) {
  const { user } = useAuth();
  if (user?.role !== 'company') return null;
  return (
    <div className="flex flex-wrap items-center gap-3">
      <ShortlistToggle studentId={student.id} studentName={student.fullName} variant="button" />
      <InviteToProjectButton student={{ id: student.id, fullName: student.fullName }} variant="outline" size="md" />
    </div>
  );
}
