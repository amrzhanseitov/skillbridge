import { conflict } from '../../lib/errors.js';
import type { ApplicationStatus, MyApplicationsTab, ProjectStatus } from '../../types/api.js';
import { normSkill } from '../shared/match-rules.js';

/**
 * Application workflow (see docs/api-contract.md, "State machine"):
 *   applied ──accept──▶ in_progress ──submit──▶ submitted ──review──▶ completed
 *   submitted ──request_changes (≤ 2)──▶ in_progress;  in_progress ──end──▶ declined;  in_progress ──leave──▶ withdrawn
 *   applied ──decline──▶ declined;  applied ──withdraw──▶ withdrawn ──apply again──▶ applied
 */
export type ApplicationAction =
  | 'accept'
  | 'decline'
  | 'withdraw'
  | 'submit'
  | 'review'
  | 'request_changes'
  | 'end'
  | 'leave';

interface Transition {
  readonly from: readonly ApplicationStatus[];
  readonly to: ApplicationStatus;
  readonly rule: string;
}

const TRANSITIONS: Record<ApplicationAction, Transition> = {
  accept: { from: ['applied'], to: 'in_progress', rule: 'Only applications waiting for a decision can be accepted' },
  decline: { from: ['applied'], to: 'declined', rule: 'Only applications waiting for a decision can be declined' },
  withdraw: { from: ['applied'], to: 'withdrawn', rule: 'Only applications waiting for a decision can be withdrawn' },
  submit: {
    from: ['in_progress'],
    to: 'submitted',
    rule: 'Deliverables can only be submitted while the project is in progress',
  },
  review: { from: ['submitted'], to: 'completed', rule: 'Only submitted work can be reviewed' },
  request_changes: { from: ['submitted'], to: 'in_progress', rule: 'Changes can only be requested on submitted work' },
  end: { from: ['in_progress'], to: 'declined', rule: 'Only projects in progress can be ended' },
  leave: { from: ['in_progress'], to: 'withdrawn', rule: 'You can only leave a project that is in progress' },
};

/** Change requests allowed per application; after that the company has to review the work. */
export const MAX_REVISIONS = 2;
export const REVISION_LIMIT_REACHED = 'Revision limit reached (2 rounds), so please review the work';
/** A change request gives the student at least this many days to rework the deliverables. */
export const REWORK_DAYS = 7;
/** Applications a student may have waiting for a decision (`applied`) at the same time. */
export const MAX_PENDING_APPLICATIONS = 10;
export const PENDING_APPLICATIONS_LIMIT = 'You have 10 pending applications. Wait for replies or withdraw one';
export const INVITED_INSTEAD = "You're invited to this project, so accept the invitation instead";
export const VERIFIED_SKILLS_OUTSIDE_PROJECT = 'Verified skills must be skills of this project';

const STATUS_DESCRIPTIONS: Record<ApplicationStatus, string> = {
  applied: 'waiting for a decision',
  in_progress: 'in progress',
  submitted: 'submitted for review',
  completed: 'already completed',
  declined: 'declined',
  withdrawn: 'withdrawn',
};

/** The status `action` leads to; throws 409 with an explanation when it is not allowed from `current`. */
export function nextStatus(action: ApplicationAction, current: ApplicationStatus): ApplicationStatus {
  const transition = TRANSITIONS[action];
  if (!transition.from.includes(current)) {
    throw conflict(`${transition.rule} (this application is ${STATUS_DESCRIPTIONS[current]}).`);
  }
  return transition.to;
}

/** Statuses shown on each "My projects" tab; withdrawn applications are listed only as "left" rows (below). */
export const TAB_STATUSES: Record<MyApplicationsTab, readonly ApplicationStatus[]> = {
  all: ['applied', 'in_progress', 'submitted', 'completed', 'declined'],
  active: ['applied', 'in_progress'],
  submitted: ['submitted'],
  completed: ['completed'],
};

/** Tabs that also list withdrawn applications whose work had started (`accepted_at` set, shown as "Left"). */
export const TAB_INCLUDES_LEFT: Record<MyApplicationsTab, boolean> = {
  all: true,
  active: false,
  submitted: false,
  completed: false,
};

/**
 * Company console ordering of applicants: work to review first, then new applications. `withdrawn` rows are only
 * the ones who left after the work started (the "Left" group, last).
 */
export const APPLICANT_STATUS_ORDER: readonly ApplicationStatus[] = [
  'submitted',
  'applied',
  'in_progress',
  'completed',
  'declined',
  'withdrawn',
];

export function assertAcceptsApplications(
  project: { readonly status: ProjectStatus; readonly deadline: string },
  today: string,
): void {
  if (project.status !== 'open') throw conflict('This project is closed and no longer accepts applications');
  if (project.deadline < today) throw conflict('The application deadline for this project has passed');
}

export interface NoticeSubject {
  readonly studentName: string;
  readonly projectId: string;
  readonly projectTitle: string;
  readonly companyName: string;
}

export interface Notice {
  readonly message: string;
  readonly link: string;
}

const companyProjectLink = (projectId: string): string => `/company/projects/${projectId}`;

/** Texts and in-app links of the notifications created by application actions. */
export const notices = {
  applied: (subject: NoticeSubject): Notice => ({
    message: `${subject.studentName} applied to ${subject.projectTitle}`,
    link: companyProjectLink(subject.projectId),
  }),
  submitted: (subject: NoticeSubject): Notice => ({
    message: `${subject.studentName} submitted deliverables for ${subject.projectTitle}`,
    link: companyProjectLink(subject.projectId),
  }),
  resubmitted: (subject: NoticeSubject): Notice => ({
    message: `${subject.studentName} resubmitted deliverables for ${subject.projectTitle}`,
    link: companyProjectLink(subject.projectId),
  }),
  accepted: (subject: NoticeSubject): Notice => ({
    message: `${subject.companyName} accepted your application for ${subject.projectTitle}`,
    link: '/my-projects?tab=active',
  }),
  /** With a reason the student is pointed to the feedback on the row. */
  declined: (subject: NoticeSubject, reason = ''): Notice => ({
    message: `${subject.companyName} declined your application for ${subject.projectTitle}${
      reason ? ', see their feedback' : ''
    }`,
    link: '/my-projects?tab=all',
  }),
  changesRequested: (subject: NoticeSubject): Notice => ({
    message: `${subject.companyName} requested changes on ${subject.projectTitle}`,
    link: '/my-projects?tab=active',
  }),
  engagementEnded: (subject: NoticeSubject): Notice => ({
    message: `${subject.companyName} ended the engagement on ${subject.projectTitle}`,
    link: '/my-projects?tab=all',
  }),
  left: (subject: NoticeSubject): Notice => ({
    message: `${subject.studentName} left ${subject.projectTitle}`,
    link: companyProjectLink(subject.projectId),
  }),
  reviewed: (subject: NoticeSubject, verifiedSkills: readonly string[]): Notice =>
    verifiedSkills.length > 0
      ? { message: `${subject.companyName} verified your skills: ${verifiedSkills.join(', ')}`, link: '/passport' }
      : { message: `${subject.companyName} reviewed your work on ${subject.projectTitle}`, link: '/my-projects?tab=completed' },
};

/**
 * The project's spelling of every requested verified skill (matched trimmed and case-insensitively), or null when
 * one of them is not a skill of the project.
 */
export function projectSpellings(requested: readonly string[], projectSkills: readonly string[]): string[] | null {
  const bySpelling = new Map(projectSkills.map((skill) => [normSkill(skill), skill]));
  const resolved = requested.map((skill) => bySpelling.get(normSkill(skill)));
  return resolved.every((skill): skill is string => skill !== undefined) ? resolved : null;
}
