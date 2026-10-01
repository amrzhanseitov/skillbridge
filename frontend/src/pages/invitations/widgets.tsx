/**
 * Cross-track widgets owned by T2 (invitations). T1 (Talent), T4 (applicant cards, project page), T5 (My Projects)
 * and T6 (passport, project details) place them; the implementations live next to this file.
 */
import { Send } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import type { StudentInvitation } from '../../api/types';
import { useAuth } from '../../auth/useAuth';
import { Button } from '../../components/ui/Button';
import { InviteModal } from './InviteModal';
import { usePendingInvitations } from './useInvitationActions';

export { InvitationsPanel } from './InvitationsPanel';
export { ProjectInvitationBanner, type ProjectInvitationBannerProps } from './ProjectInvitationBanner';
export { ProjectInvitationsSection, type ProjectInvitationsSectionProps } from './ProjectInvitationsSection';

export interface InviteToProjectButtonProps {
  readonly student: { readonly id: string; readonly fullName: string };
  /** Pre-selects this project in the InviteModal. */
  readonly defaultProjectId?: string;
  /** Default "Invite to project". */
  readonly label?: string;
  readonly variant?: 'primary' | 'outline' | 'ghost';
  readonly size?: 'sm' | 'md';
  readonly className?: string;
}

/** Company viewers only: opens the InviteModal (project select, message, quota). */
export function InviteToProjectButton({
  student,
  defaultProjectId,
  label = 'Invite to project',
  variant = 'primary',
  size = 'sm',
  className,
}: InviteToProjectButtonProps): ReactNode {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  if (user?.role !== 'company') return null;
  return (
    <>
      <Button
        variant={variant}
        size={size}
        className={className}
        icon={<Send size={14} nonScalingStroke className="size-3.5" aria-hidden />}
        onClick={() => setOpen(true)}
      >
        {label}
      </Button>
      {open && <InviteModal student={student} defaultProjectId={defaultProjectId} onClose={() => setOpen(false)} />}
    </>
  );
}

/** Pending, not expired invitations of the signed-in student (the navy count chip on the Invitations tab). */
export function usePendingInvitationCount(): number {
  return usePendingInvitations().length;
}

/**
 * The signed-in student's pending invitation to a project, from the invitations list. Prefer
 * `ProjectDetails.myInvitation` on the project page (no extra request).
 */
export function usePendingInvitation(projectId: string): StudentInvitation | null {
  return usePendingInvitations().find((invitation) => invitation.project.id === projectId) ?? null;
}
