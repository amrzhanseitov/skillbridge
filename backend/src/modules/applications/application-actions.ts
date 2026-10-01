import type { Db } from '../../db/pool.js';
import { addDays, dueDateFor } from '../../lib/dates.js';
import { conflict, validationError } from '../../lib/errors.js';
import type { CompanyApplicant, MyApplication } from '../../types/api.js';
import type { AuthUser } from '../auth/types.js';
import type { ApplicationState } from './application-repository.js';
import {
  MAX_REVISIONS,
  notices,
  projectSpellings,
  REVISION_LIMIT_REACHED,
  REWORK_DAYS,
  VERIFIED_SKILLS_OUTSIDE_PROJECT,
} from './application-rules.js';
import type {
  DeclineInput,
  EndEngagementInput,
  LeaveProjectInput,
  RequestChangesInput,
  ReviewInput,
  SubmissionInput,
} from './application-schemas.js';
import {
  loaded,
  notifyCompanyOwner,
  notifyStudent,
  ownerStudent,
  owningCompany,
  runTransition,
  type TransitionContext,
} from './application-workflow.js';

/** Workflow actions on an existing application (docs/api-contract.md, "State machine"), one transaction each. */

const mine = ({ state, apps }: TransitionContext): Promise<MyApplication> =>
  apps.findMine(state.id).then(loaded);
const applicant = ({ state, apps }: TransitionContext): Promise<CompanyApplicant> =>
  apps.findApplicant(state.id).then(loaded);

export function withdraw(db: Db, student: AuthUser, applicationId: string): Promise<MyApplication> {
  return runTransition(db, applicationId, {
    action: 'withdraw',
    actor: student,
    authorize: ownerStudent(student),
    event: { type: 'withdrawn' },
    finish: mine,
  });
}

/** First submission, or a resubmission after a change request (the submission row is replaced). */
export function submit(db: Db, student: AuthUser, applicationId: string, input: SubmissionInput): Promise<MyApplication> {
  const isResubmission = (state: ApplicationState): boolean => state.revisionCount > 0;
  return runTransition(db, applicationId, {
    action: 'submit',
    actor: student,
    authorize: ownerStudent(student),
    write: async ({ state, next, apps }) => {
      await apps.setStatus(state.id, next);
      await apps.saveSubmission(state.id, input);
    },
    event: (state) => ({ type: isResubmission(state) ? 'resubmitted' : 'submitted' }),
    finish: async (context) => {
      const notice = isResubmission(context.state) ? notices.resubmitted : notices.submitted;
      await notifyCompanyOwner(context.notifications, context.state, notice(context.state));
      return mine(context);
    },
  });
}

export function accept(db: Db, company: AuthUser, applicationId: string): Promise<CompanyApplicant> {
  return runTransition(db, applicationId, {
    action: 'accept',
    actor: company,
    authorize: owningCompany(company),
    write: ({ state, today, apps }) =>
      apps.markStarted(state.id, { source: state.source, dueDate: dueDateFor(today, state.durationWeeks) }),
    event: { type: 'accepted' },
    finish: async (context) => {
      await notifyStudent(context.notifications, context.state, notices.accepted(context.state));
      return applicant(context);
    },
  });
}

export function decline(db: Db, company: AuthUser, applicationId: string, input: DeclineInput): Promise<CompanyApplicant> {
  return runTransition(db, applicationId, {
    action: 'decline',
    actor: company,
    authorize: owningCompany(company),
    write: ({ state, next, apps }) => apps.setDecision(state.id, next, input.reason),
    event: { type: 'declined', note: input.reason },
    finish: async (context) => {
      await notifyStudent(context.notifications, context.state, notices.declined(context.state, input.reason));
      return applicant(context);
    },
  });
}

export function requestChanges(
  db: Db,
  company: AuthUser,
  applicationId: string,
  input: RequestChangesInput,
): Promise<CompanyApplicant> {
  return runTransition(db, applicationId, {
    action: 'request_changes',
    actor: company,
    authorize: owningCompany(company),
    guard: (state) => {
      if (state.revisionCount >= MAX_REVISIONS) throw conflict(REVISION_LIMIT_REACHED);
    },
    write: ({ state, today, apps }) => apps.markChangesRequested(state.id, addDays(today, REWORK_DAYS)),
    event: { type: 'changes_requested', note: input.note },
    finish: async (context) => {
      await notifyStudent(context.notifications, context.state, notices.changesRequested(context.state));
      return applicant(context);
    },
  });
}

export function endEngagement(
  db: Db,
  company: AuthUser,
  applicationId: string,
  input: EndEngagementInput,
): Promise<CompanyApplicant> {
  return runTransition(db, applicationId, {
    action: 'end',
    actor: company,
    authorize: owningCompany(company),
    write: ({ state, next, apps }) => apps.setDecision(state.id, next, input.reason),
    event: { type: 'engagement_ended', note: input.reason },
    finish: async (context) => {
      await notifyStudent(context.notifications, context.state, notices.engagementEnded(context.state));
      return applicant(context);
    },
  });
}

/** The reason goes only into the event note: `decision_reason` stays the company's. */
export function leave(db: Db, student: AuthUser, applicationId: string, input: LeaveProjectInput): Promise<MyApplication> {
  return runTransition(db, applicationId, {
    action: 'leave',
    actor: student,
    authorize: ownerStudent(student),
    event: { type: 'left', note: input.reason },
    finish: async (context) => {
      await notifyCompanyOwner(context.notifications, context.state, notices.left(context.state));
      return mine(context);
    },
  });
}

/** Omitted → every project skill; otherwise each entry must be a project skill, stored with the project's spelling. */
function verifiedSkillsFor(requested: readonly string[] | undefined, projectSkills: readonly string[]): string[] {
  if (requested === undefined) return [...projectSkills];
  const spelled = projectSpellings(requested, projectSkills);
  if (spelled === null) {
    throw validationError(`verifiedSkills: ${VERIFIED_SKILLS_OUTSIDE_PROJECT}`, [
      { field: 'verifiedSkills', message: VERIFIED_SKILLS_OUTSIDE_PROJECT },
    ]);
  }
  return spelled;
}

export function review(db: Db, company: AuthUser, applicationId: string, input: ReviewInput): Promise<CompanyApplicant> {
  const skillsOf = (state: ApplicationState): string[] => verifiedSkillsFor(input.verifiedSkills, state.projectSkills);
  return runTransition(db, applicationId, {
    action: 'review',
    actor: company,
    authorize: owningCompany(company),
    guard: (state) => {
      skillsOf(state); // 400 before anything is written
    },
    write: async ({ state, next, apps }) => {
      await apps.setStatus(state.id, next);
      await apps.saveReview(state.id, { rating: input.rating, feedback: input.feedback, verifiedSkills: skillsOf(state) });
    },
    event: { type: 'reviewed' },
    finish: async (context) => {
      const notice = notices.reviewed(context.state, skillsOf(context.state));
      await notifyStudent(context.notifications, context.state, notice);
      return applicant(context);
    },
  });
}
