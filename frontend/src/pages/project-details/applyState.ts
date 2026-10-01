import type { ApplicationStatus, AuthUser, ProjectDetails } from '../../api/types';

/** API limit for the optional application `motivation` (docs/api-contract.md). */
export const MOTIVATION_MAX_LENGTH = 2000;
/** Below this many characters the modal suggests (never requires) a little more detail. */
export const MOTIVATION_SOFT_MIN = 50;

/** The hint under the motivation box: a soft nudge while a started note is still very short. */
export function motivationHint(text: string, companyName: string): string {
  const length = text.trim().length;
  if (length > 0 && length < MOTIVATION_SOFT_MIN) {
    return `A sentence or two about relevant work helps ${companyName} choose you (${length} / ${MOTIVATION_SOFT_MIN} characters suggested).`;
  }
  return 'Optional — mention relevant coursework, projects or links to your work.';
}

/** What the stats card shows in place of the Figma "Apply Now" button. */
export type ApplyState =
  | { readonly kind: 'loading' }
  | { readonly kind: 'anonymous' }
  | { readonly kind: 'apply' }
  | { readonly kind: 'applied'; readonly status: ApplicationStatus }
  /** v0.0.2: a pending invitation replaces Apply (the student answers it in the invitation banner). */
  | { readonly kind: 'invited' }
  | { readonly kind: 'owner' }
  | { readonly kind: 'company' }
  | { readonly kind: 'closed' };

export type ApplyStateProject = Pick<ProjectDetails, 'status' | 'deadline' | 'company' | 'myApplication'> &
  Partial<Pick<ProjectDetails, 'myInvitation'>>;

/** Open and the deadline (YYYY-MM-DD) is today or later — the same rule the API uses for applying. */
export function isAcceptingApplications(project: Pick<ProjectDetails, 'status' | 'deadline'>, today: string): boolean {
  return project.status === 'open' && project.deadline >= today;
}

/**
 * A signed-in student's pending invitation (the server only sends one that has not expired) replaces Apply, unless
 * the student already has a live application.
 */
export function showsInvitation(viewer: AuthUser | null | undefined, project: ApplyStateProject): boolean {
  const application = project.myApplication;
  const liveApplication = application !== null && application.status !== 'withdrawn';
  return viewer?.role === 'student' && Boolean(project.myInvitation) && !liveApplication;
}

/**
 * @param viewer the signed-in user, `null` when anonymous, `undefined` while the session is still loading
 * @param today  YYYY-MM-DD (local date)
 */
export function resolveApplyState(viewer: AuthUser | null | undefined, project: ApplyStateProject, today: string): ApplyState {
  if (viewer === undefined) return { kind: 'loading' };
  if (viewer?.role === 'company' && viewer.company?.id === project.company.id) return { kind: 'owner' };
  const application = project.myApplication;
  if (viewer?.role === 'student' && application && application.status !== 'withdrawn') {
    return { kind: 'applied', status: application.status };
  }
  if (showsInvitation(viewer, project)) return { kind: 'invited' };
  if (!isAcceptingApplications(project, today)) return { kind: 'closed' };
  if (!viewer) return { kind: 'anonymous' };
  if (viewer.role === 'company') return { kind: 'company' };
  return { kind: 'apply' };
}

/** Short enough to sit on one line next to the status pill in the 344px-wide stats card. */
const HELPER_TEXT: Record<ApplicationStatus, string> = {
  applied: 'Your application is being reviewed',
  in_progress: "You're working on this project",
  submitted: 'Deliverables sent, awaiting review',
  completed: 'Skills verified in your Skill Passport',
  declined: 'The company chose other applicants',
  withdrawn: 'You withdrew this application',
};

/** One line under the status pill for a student who already applied. */
export function applicationHelperText(status: ApplicationStatus): string {
  return HELPER_TEXT[status];
}

/** Sign-in link that brings the visitor back to this project afterwards. */
export function loginPathFor(projectId: string): string {
  return `/login?next=/projects/${encodeURIComponent(projectId)}`;
}
