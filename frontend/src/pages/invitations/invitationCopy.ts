import type {
  CompanyProjectRow,
  InvitationDeclineReason,
  InvitationQuota,
  InvitationStatus,
  UnavailableProject,
  UnavailableProjectReason,
} from '../../api/types';
import type { ChoiceOption } from '../../components/ui/ChoiceChips';
import type { PillTone } from '../../components/ui/Pill';

/** Texts and pure helpers shared by the invitation widgets. */

export const SAFETY_HINT = 'Never share passwords or pay to get a project.';

/** The student's decline reasons (ChoiceChips), in their own words. */
export const DECLINE_REASON_OPTIONS: readonly ChoiceOption<InvitationDeclineReason>[] = [
  { value: 'busy', label: "I'm too busy right now" },
  { value: 'not_interested', label: 'Not interested' },
  { value: 'skills_mismatch', label: "My skills don't match" },
  { value: 'other', label: 'Other reason' },
];

/** The same reasons as the company reads them. */
export const DECLINE_REASON_LABEL: Record<InvitationDeclineReason, string> = {
  busy: 'Too busy right now',
  not_interested: 'Not interested',
  skills_mismatch: "Skills don't match",
  other: 'Other reason',
};

const UNAVAILABLE_LABEL: Record<UnavailableProjectReason, string> = {
  already_applied: 'already applied',
  already_invited: 'already invited',
  declined: 'declined your invitation',
  reinvite_limit: 'already re-invited once',
};

interface StatusLook {
  readonly label: string;
  readonly tone: PillTone;
}

/** The pill of an invitation that is no longer pending (student side). */
export const STUDENT_STATUS: Record<Exclude<InvitationStatus, 'pending'>, StatusLook> = {
  accepted: { label: 'Accepted', tone: 'success' },
  declined: { label: 'Declined', tone: 'gray' },
  cancelled: { label: 'Withdrawn by company', tone: 'gray' },
  expired: { label: 'Expired', tone: 'gray' },
};

/** The conversation of a started project on the Messages page (`/messages?application=<id>`). */
export function conversationPath(applicationId: string): string {
  return `/messages?application=${encodeURIComponent(applicationId)}`;
}

export function firstName(fullName: string): string {
  return fullName.trim().split(/\s+/)[0] ?? '';
}

/** The InviteModal's prefilled message. */
export function defaultInviteMessage(fullName: string): string {
  const name = firstName(fullName);
  const greeting = name ? `Hi ${name}, ` : 'Hi, ';
  return `${greeting}we think your skills are a great fit for this project and would love to have you on board.`;
}

/** "2 of 30 pending invitations", plus the daily cap for unverified companies. */
export function quotaLine(quota: InvitationQuota): string {
  const pending = `${quota.pending} of ${quota.limit} pending invitations`;
  return quota.dailyLimit === null ? pending : `${pending} · ${quota.sentLast24h} of ${quota.dailyLimit} sent in the last 24 hours`;
}

export function quotaReached(quota: InvitationQuota): boolean {
  return quota.pending >= quota.limit || (quota.dailyLimit !== null && quota.sentLast24h >= quota.dailyLimit);
}

export interface InviteOption {
  readonly id: string;
  readonly title: string;
  /** Why the project can't be picked for this student; null = available. */
  readonly unavailable: string | null;
}

/** Open, not expired projects in console order; the ones the student can't be invited to are flagged. */
export function inviteOptions(
  projects: readonly CompanyProjectRow[],
  unavailable: readonly UnavailableProject[],
): readonly InviteOption[] {
  const reasons = new Map(unavailable.map((entry) => [entry.projectId, UNAVAILABLE_LABEL[entry.reason]]));
  return projects
    .filter((project) => project.status === 'open' && !project.isExpired)
    .map((project) => ({ id: project.id, title: project.title, unavailable: reasons.get(project.id) ?? null }));
}

/** The preselected project: the requested one when available, else the first available one ('' = none). */
export function initialProject(options: readonly InviteOption[], preferred: string | undefined): string {
  const available = options.filter((option) => option.unavailable === null);
  return available.find((option) => option.id === preferred)?.id ?? available[0]?.id ?? '';
}
