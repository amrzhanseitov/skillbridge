import { notices as applicationNotices } from '../modules/applications/application-rules.js';
import { notices as invitationNotices } from '../modules/invitations/invitation-rules.js';
import { messageNotice } from '../modules/messages/message-rules.js';
import { NOTIFICATION_KIND } from '../modules/notifications/notification-repository.js';
import {
  type Applicant,
  type ShowcaseContext,
  showcaseApplicationId,
  showcaseInvitationId,
  subjectFor,
} from './showcase-model.js';
import {
  APP_STORE_KIT,
  APP_STORE_KIT_WORK,
  days,
  REFERRAL_INVITATION,
  REFERRAL_SCREENS,
  SHOWCASE_COMPANY,
  UNLOCK_FLOW,
  UNLOCK_FLOW_WORK,
} from './showcase-story.js';
import type { NewNotice } from './showcase-writers.js';

/**
 * The bell of both sides, written with the live app's own notice texts: unread for what just happened
 * (invitation, Dana's reply, the resubmission, a new applicant's question), read for the history.
 */
export function showcaseNotices(ctx: ShowcaseContext, applicants: readonly Applicant[]): NewNotice[] {
  return [...studentNotices(ctx), ...ownerNotices(ctx, applicants)];
}

function studentNotices(ctx: ShowcaseContext): NewNotice[] {
  const userId = ctx.student.id;
  const current = subjectFor(UNLOCK_FLOW, ctx.student.fullName);
  const finished = subjectFor(APP_STORE_KIT, ctx.student.fullName);
  const referral = subjectFor(REFERRAL_SCREENS, ctx.student.fullName);
  const currentId = showcaseApplicationId(UNLOCK_FLOW);
  return [
    { userId, ...applicationNotices.reviewed(finished, APP_STORE_KIT_WORK.review.verifiedSkills), ago: APP_STORE_KIT_WORK.reviewedAgo, read: true },
    { userId, ...invitationNotices.invited(current), ago: UNLOCK_FLOW_WORK.invitedAgo, read: true, kind: NOTIFICATION_KIND.invitation, refId: showcaseInvitationId(UNLOCK_FLOW) },
    { userId, ...applicationNotices.changesRequested(current), ago: UNLOCK_FLOW_WORK.changesRequestedAgo, read: true },
    { userId, ...invitationNotices.invited(referral), ago: REFERRAL_INVITATION.ago, read: false, kind: NOTIFICATION_KIND.invitation, refId: showcaseInvitationId(REFERRAL_SCREENS) },
    {
      userId,
      ...messageNotice({ applicationId: currentId, projectTitle: current.projectTitle, senderName: SHOWCASE_COMPANY.name }),
      ago: lastCompanyMessageAgo(),
      read: false,
      kind: NOTIFICATION_KIND.message,
      refId: currentId,
    },
  ];
}

function ownerNotices(ctx: ShowcaseContext, applicants: readonly Applicant[]): NewNotice[] {
  const userId = ctx.ownerId;
  const current = subjectFor(UNLOCK_FLOW, ctx.student.fullName);
  const newest = Math.min(...applicants.map((applicant) => applicant.appliedAgo));
  const applied = applicants.map((applicant): NewNotice => ({
    userId,
    ...applicationNotices.applied(subjectFor(REFERRAL_SCREENS, applicant.fullName)),
    ago: applicant.appliedAgo,
    read: applicant.appliedAgo > newest,
  }));
  const questions = applicants.flatMap((applicant): NewNotice[] => {
    const last = applicant.messages?.length ? Math.min(...applicant.messages.map((message) => message.ago)) : null;
    if (last === null) return [];
    const id = showcaseApplicationId(`${REFERRAL_SCREENS}:${applicant.studentKey}`);
    const subject = subjectFor(REFERRAL_SCREENS, applicant.fullName);
    return [{
      userId,
      ...messageNotice({ applicationId: id, projectTitle: subject.projectTitle, senderName: applicant.fullName }),
      ago: last,
      read: false,
      kind: NOTIFICATION_KIND.message,
      refId: id,
    }];
  });
  return [
    { userId, ...invitationNotices.accepted(current), ago: UNLOCK_FLOW_WORK.acceptedAgo, read: true, kind: NOTIFICATION_KIND.invitation, refId: showcaseInvitationId(UNLOCK_FLOW) },
    { userId, ...applicationNotices.submitted(current), ago: UNLOCK_FLOW_WORK.firstSubmittedAgo, read: true },
    ...applied,
    { userId, ...applicationNotices.resubmitted(current), ago: UNLOCK_FLOW_WORK.resubmittedAgo, read: false },
    ...questions,
  ];
}

function lastCompanyMessageAgo(): number {
  const fromCompany = UNLOCK_FLOW_WORK.messages.filter((message) => message.from === 'company');
  return fromCompany.length ? Math.min(...fromCompany.map((message) => message.ago)) : days(1);
}
