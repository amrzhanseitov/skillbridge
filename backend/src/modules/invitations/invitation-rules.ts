/**
 * Direct invitations (docs/api-contract.md, "Invitations"): the pure rules, texts and SQL fragments shared by the
 * company side (invite, cancel, lists) and the student side (accept, decline, lists). A pending invitation reads
 * as 'expired' once its stored expiry or the project deadline has passed, or the listing is closed (`expiredSql`);
 * 'expired' is never stored, and "today" always comes from Node's `todayIsoDate()`.
 */

/** An invitation lives 14 days from the day it was sent (or reopened). */
export const INVITATION_TTL_DAYS = 14;
/** A cancelled or expired invitation can be reopened once (reopen_count 0 → 1). */
export const MAX_REOPENS = 1;
/** The same student is never notified about the same invitation twice within this window. */
export const RENOTIFY_AFTER_MS = 7 * 24 * 60 * 60 * 1000;
export const INVITE_MESSAGE_MAX = 1000;
export const ACCEPT_MOTIVATION_MAX = 2000;

const PENDING_LIMIT = { unverified: 5, verified: 30 } as const;
const DAILY_LIMIT_UNVERIFIED = 20;

export interface QuotaLimits {
  /** Max pending, not expired invitations of the company. */
  readonly limit: number;
  /** Max invitations sent or reopened per rolling 24 hours; null = no cap (verified companies). */
  readonly dailyLimit: number | null;
}

export function quotaLimits(isVerified: boolean): QuotaLimits {
  return isVerified
    ? { limit: PENDING_LIMIT.verified, dailyLimit: null }
    : { limit: PENDING_LIMIT.unverified, dailyLimit: DAILY_LIMIT_UNVERIFIED };
}

// ---------- messages ----------

export const INVITATION_NOT_FOUND = 'Invitation not found';
export const STUDENT_NOT_FOUND = 'Student not found';
export const messages = {
  ownerless: "This company can't take new people yet",
  alreadyApplied: 'This student already applied, so review their application instead',
  alreadyInvited: 'You already invited this student to this project',
  declined: 'This student declined this invitation',
  accepted: 'This student already accepted an invitation to this project',
  reopenLimit: 'You can re-invite a student to the same project only once',
  pendingQuota: (limit: number) => `You have ${limit} pending invitations. Wait for replies or cancel one`,
  dailyQuota: (limit: number) => `Unverified companies can send up to ${limit} invitations a day. Try again tomorrow`,
  notOpen: 'This invitation is no longer open',
  cancelOnlyPending: 'Only pending invitations can be cancelled',
} as const;

// ---------- notifications (never carry the invitation message) ----------

export interface InvitationNotice {
  readonly message: string;
  readonly link: string;
}

export interface InvitationSubject {
  readonly companyName: string;
  readonly studentName: string;
  readonly projectId: string;
  readonly projectTitle: string;
}

type StudentNoticeSubject = Pick<InvitationSubject, 'companyName' | 'projectTitle'>;
type OwnerNoticeSubject = Pick<InvitationSubject, 'studentName' | 'projectId' | 'projectTitle'>;

export const notices = {
  invited: (subject: StudentNoticeSubject): InvitationNotice => ({
    message: `${subject.companyName} invited you to ${subject.projectTitle}`,
    link: '/my-projects?tab=invitations',
  }),
  accepted: (subject: OwnerNoticeSubject): InvitationNotice => ({
    message: `${subject.studentName} accepted your invitation to ${subject.projectTitle}`,
    link: `/company/projects/${subject.projectId}`,
  }),
  declined: (subject: OwnerNoticeSubject): InvitationNotice => ({
    message: `${subject.studentName} declined your invitation to ${subject.projectTitle}`,
    link: `/company/projects/${subject.projectId}`,
  }),
};

// ---------- SQL fragments (aliases: i = project_invitations, p = projects) ----------

const PLACEHOLDER = /^\$[1-9]\d{0,2}$/;

function placeholder(param: string): string {
  if (!PLACEHOLDER.test(param)) throw new Error(`Expected a numbered SQL placeholder such as $1, got ${JSON.stringify(param)}`);
  return param;
}

/** TRUE for a pending invitation that reads as expired on `todayParam` (a DATE parameter). */
export function expiredSql(todayParam: string): string {
  const today = placeholder(todayParam);
  return `(i.status = 'pending' AND (i.expires_on < ${today}::date OR p.deadline < ${today}::date OR p.status <> 'open'))`;
}

/** TRUE for a pending invitation that has not expired: it still counts, and it can be accepted or cancelled. */
export function openSql(todayParam: string): string {
  return `(i.status = 'pending' AND NOT ${expiredSql(todayParam)})`;
}

/** The derived status column. */
export function statusSql(todayParam: string): string {
  return `(CASE WHEN ${expiredSql(todayParam)} THEN 'expired' ELSE i.status END)`;
}

/** The last day it can be accepted: the earlier of the stored expiry and the project deadline, as YYYY-MM-DD. */
export const EXPIRES_ON_SQL = `to_char(LEAST(i.expires_on, p.deadline), 'YYYY-MM-DD')`;
