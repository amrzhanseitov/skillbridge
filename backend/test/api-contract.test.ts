import { describe, expect, it } from 'vitest';
import type * as Contract from '../../frontend/src/api/types.js';
import type { ErrorCode } from '../src/lib/errors.js';
import type * as Api from '../src/types/api.js';

/**
 * Compile-time guard: `npm run typecheck` fails when the backend mirror (`src/types/api.ts`) drifts from the
 * frontend contract (`frontend/src/api/types.ts`, the source of truth).
 * - Responses: the backend DTO must be assignable to the frontend one and declare the same top-level keys
 *   (`Mirrors`), so a field can be neither missing, misspelled, differently nullable nor extra.
 * - Requests and queries: everything the frontend may send must be accepted by the backend mirror (`Accepts`).
 * - Enumerations (string unions): identical in both directions (`Same`), so neither side gains or loses a value.
 * - Privacy: payloads that other people see must not even declare private fields (`Lacks`).
 */
type Satisfies<Backend, Frontend> = [Backend] extends [Frontend] ? true : false;
type Accepts<Backend, Frontend> = [Frontend] extends [Backend] ? true : false;
type Same<A, B> = [A] extends [B] ? ([B] extends [A] ? true : false) : false;
type Mirrors<Backend, Frontend> =
  Satisfies<Backend, Frontend> extends true ? Same<keyof Backend, keyof Frontend> : false;
type Lacks<T, Key extends string> = [Extract<keyof T, Key>] extends [never] ? true : false;
type Expect<T extends true> = T;

type EnumChecks = [
  Expect<Same<Api.UserRole, Contract.UserRole>>,
  Expect<Same<ErrorCode, Contract.ErrorCode>>,
  Expect<Same<Api.TeamSize, Contract.TeamSize>>,
  Expect<Same<Api.WorkFormat, Contract.WorkFormat>>,
  Expect<Same<Api.ProjectStatus, Contract.ProjectStatus>>,
  Expect<Same<Api.DurationFilter, Contract.DurationFilter>>,
  Expect<Same<Api.PaidFilter, Contract.PaidFilter>>,
  Expect<Same<Api.ProjectSort, Contract.ProjectSort>>,
  Expect<Same<Api.ApplicationStatus, Contract.ApplicationStatus>>,
  Expect<Same<Api.MyApplicationsTab, Contract.MyApplicationsTab>>,
  Expect<Same<Api.ApplicationSource, Contract.ApplicationSource>>,
  Expect<Same<Api.ApplicationEventType, Contract.ApplicationEventType>>,
  Expect<Same<Api.SkillEvidenceLevel, Contract.SkillEvidenceLevel>>,
  Expect<Same<Api.MatchLabel, Contract.MatchLabel>>,
  Expect<Same<Api.ProfileVisibility, Contract.ProfileVisibility>>,
  Expect<Same<Api.TalentSort, Contract.TalentSort>>,
  Expect<Same<Api.InvitationStatus, Contract.InvitationStatus>>,
  Expect<Same<Api.InvitationDeclineReason, Contract.InvitationDeclineReason>>,
  Expect<Same<Api.MyInvitationsFilter, Contract.MyInvitationsFilter>>,
  Expect<Same<Api.UnavailableProjectReason, Contract.UnavailableProjectReason>>,
  Expect<Same<Api.AssistantRole, Contract.AssistantRole>>,
];

type ResponseChecks = [
  // companies
  Expect<Mirrors<Api.CompanySummary, Contract.CompanySummary>>,
  Expect<Mirrors<Api.CompanyDetails, Contract.CompanyDetails>>,
  Expect<Mirrors<Api.CompanyReviewExcerpt, Contract.CompanyReviewExcerpt>>,
  Expect<Mirrors<Api.CompanyPublicStats, Contract.CompanyPublicStats>>,
  Expect<Mirrors<Api.CompanyPublicProfile, Contract.CompanyPublicProfile>>,
  // projects
  Expect<Mirrors<Api.ProjectSummary, Contract.ProjectSummary>>,
  Expect<Mirrors<Api.ProjectDetails, Contract.ProjectDetails>>,
  Expect<Mirrors<Api.ProjectFilters, Contract.ProjectFilters>>,
  Expect<Mirrors<Api.RecommendedProject, Contract.RecommendedProject>>,
  // applications and workflow
  Expect<Mirrors<Api.Submission, Contract.Submission>>,
  Expect<Mirrors<Api.Review, Contract.Review>>,
  Expect<Mirrors<Api.ChangeRequest, Contract.ChangeRequest>>,
  Expect<Mirrors<Api.ApplicationWorkflowFields, Contract.ApplicationWorkflowFields>>,
  Expect<Mirrors<Api.MyApplication, Contract.MyApplication>>,
  Expect<Mirrors<Api.CompanyApplicant, Contract.CompanyApplicant>>,
  Expect<Mirrors<Api.RankedApplicant, Contract.RankedApplicant>>,
  Expect<Mirrors<Api.ApplicationEvent, Contract.ApplicationEvent>>,
  Expect<Mirrors<Api.Certificate, Contract.Certificate>>,
  Expect<Mirrors<Api.CertificateStudent, Contract.CertificateStudent>>,
  // company console
  Expect<Mirrors<Api.CompanyProjectRow, Contract.CompanyProjectRow>>,
  Expect<Mirrors<Api.CompanyDashboard, Contract.CompanyDashboard>>,
  Expect<Mirrors<Api.CompanyProjectDetails, Contract.CompanyProjectDetails>>,
  // matching engine
  Expect<Mirrors<Api.Availability, Contract.Availability>>,
  Expect<Mirrors<Api.SkillMatch, Contract.SkillMatch>>,
  Expect<Mirrors<Api.MatchBreakdown, Contract.MatchBreakdown>>,
  Expect<Mirrors<Api.TalentSignals, Contract.TalentSignals>>,
  // students
  Expect<Mirrors<Api.StudentSummary, Contract.StudentSummary>>,
  Expect<Mirrors<Api.StudentProfile, Contract.StudentProfile>>,
  Expect<Mirrors<Api.VerifiedSkill, Contract.VerifiedSkill>>,
  Expect<Mirrors<Api.CompletedProjectEvidence, Contract.CompletedProjectEvidence>>,
  Expect<Mirrors<Api.ProfileStats, Contract.ProfileStats>>,
  Expect<Mirrors<Api.ProfileCompletion, Contract.ProfileCompletion>>,
  Expect<Mirrors<Api.StudentVisibility, Contract.StudentVisibility>>,
  Expect<Mirrors<Api.StudentProfilePayload, Contract.StudentProfilePayload>>,
  Expect<Mirrors<Api.SkillPassport, Contract.SkillPassport>>,
  // talent and shortlist
  Expect<Mirrors<Api.RelatedInvitation, Contract.RelatedInvitation>>,
  Expect<Mirrors<Api.RelatedApplication, Contract.RelatedApplication>>,
  Expect<Mirrors<Api.TalentRelation, Contract.TalentRelation>>,
  Expect<Mirrors<Api.TalentCard, Contract.TalentCard>>,
  Expect<Mirrors<Api.TalentFilters, Contract.TalentFilters>>,
  Expect<Mirrors<Api.ShortlistMark, Contract.ShortlistMark>>,
  Expect<Mirrors<Api.ShortlistEntry, Contract.ShortlistEntry>>,
  // invitations
  Expect<Mirrors<Api.InvitationSender, Contract.InvitationSender>>,
  Expect<Mirrors<Api.InvitedProject, Contract.InvitedProject>>,
  Expect<Mirrors<Api.PendingInvitation, Contract.PendingInvitation>>,
  Expect<Mirrors<Api.StudentInvitation, Contract.StudentInvitation>>,
  Expect<Mirrors<Api.CompanyInvitation, Contract.CompanyInvitation>>,
  Expect<Mirrors<Api.InvitationQuota, Contract.InvitationQuota>>,
  Expect<Mirrors<Api.UnavailableProject, Contract.UnavailableProject>>,
  Expect<Mirrors<Api.CompanyInvitationList, Contract.CompanyInvitationList>>,
  // messages
  Expect<Mirrors<Api.ThreadCounterpart, Contract.ThreadCounterpart>>,
  Expect<Mirrors<Api.ThreadMessage, Contract.ThreadMessage>>,
  Expect<Mirrors<Api.MessageThread, Contract.MessageThread>>,
  Expect<Mirrors<Api.ThreadLastMessage, Contract.ThreadLastMessage>>,
  Expect<Mirrors<Api.ThreadSummary, Contract.ThreadSummary>>,
  Expect<Mirrors<Api.ThreadList, Contract.ThreadList>>,
  // notifications
  Expect<Mirrors<Api.AppNotification, Contract.AppNotification>>,
  Expect<Mirrors<Api.NotificationList, Contract.NotificationList>>,
  // AI assistant
  Expect<Mirrors<Api.AssistantMessage, Contract.AssistantMessage>>,
  Expect<Mirrors<Api.AssistantReply, Contract.AssistantReply>>,
  // account settings
  Expect<Mirrors<Api.SignedOutSessions, Contract.SignedOutSessions>>,
];

type RequestChecks = [
  Expect<Accepts<Api.ProjectListQuery, Contract.ProjectListQuery>>,
  Expect<Accepts<Api.UpdateCompanyInput, Contract.UpdateCompanyInput>>,
  Expect<Accepts<Api.UpdateProjectInput, Contract.UpdateProjectInput>>,
  Expect<Accepts<Api.DeclineInput, Contract.DeclineInput>>,
  Expect<Accepts<Api.RequestChangesInput, Contract.RequestChangesInput>>,
  Expect<Accepts<Api.EndEngagementInput, Contract.EndEngagementInput>>,
  Expect<Accepts<Api.LeaveProjectInput, Contract.LeaveProjectInput>>,
  Expect<Accepts<Api.UpdateProfileInput, Contract.UpdateProfileInput>>,
  Expect<Accepts<Api.UpdateVisibilityInput, Contract.UpdateVisibilityInput>>,
  Expect<Accepts<Api.TalentQuery, Contract.TalentQuery>>,
  Expect<Accepts<Api.ShortlistInput, Contract.ShortlistInput>>,
  Expect<Accepts<Api.ShortlistQuery, Contract.ShortlistQuery>>,
  Expect<Accepts<Api.CompanyInvitationQuery, Contract.CompanyInvitationQuery>>,
  Expect<Accepts<Api.InviteInput, Contract.InviteInput>>,
  Expect<Accepts<Api.AcceptInvitationInput, Contract.AcceptInvitationInput>>,
  Expect<Accepts<Api.DeclineInvitationInput, Contract.DeclineInvitationInput>>,
  Expect<Accepts<Api.SendMessageInput, Contract.SendMessageInput>>,
  Expect<Accepts<Api.ReportMessageInput, Contract.ReportMessageInput>>,
  Expect<Accepts<Api.ChangePasswordInput, Contract.ChangePasswordInput>>,
  Expect<Accepts<Api.AssistantChatInput, Contract.AssistantChatInput>>,
];

/** Fields that must never be declared on payloads seen by other people (see docs/api-contract.md, Privacy). */
type PrivateStudentField = 'email' | 'gpa';
type ShortlistField = 'note' | 'tags';

type PrivacyChecks = [
  // Talent search, applicants and invitations never carry a student's email or GPA.
  Expect<Lacks<Contract.StudentSummary, PrivateStudentField>>,
  Expect<Lacks<Contract.TalentCard, PrivateStudentField | ShortlistField>>,
  Expect<Lacks<Contract.TalentSignals, PrivateStudentField>>,
  Expect<Lacks<Contract.ThreadCounterpart, PrivateStudentField>>,
  Expect<Lacks<Contract.CertificateStudent, PrivateStudentField>>,
  // A company's private shortlist notes never reach student-facing or public payloads.
  Expect<Lacks<Contract.StudentProfilePayload, ShortlistField>>,
  Expect<Lacks<Contract.StudentInvitation, ShortlistField>>,
  Expect<Lacks<Contract.ProjectDetails, ShortlistField>>,
  Expect<Lacks<Contract.CompanyApplicant, ShortlistField>>,
  // Notifications never contain a message body; public review excerpts quote first names only.
  Expect<Lacks<Contract.AppNotification, 'body'>>,
  Expect<Lacks<Contract.CompanyReviewExcerpt, 'studentId' | 'studentFullName' | 'studentName'>>,
];

describe('API contract types', () => {
  it('backend responses mirror frontend/src/api/types.ts (checked by the typecheck)', () => {
    const enums: EnumChecks[number] = true;
    const responses: ResponseChecks[number] = true;
    expect(enums && responses).toBe(true);
  });

  it('backend request types accept everything the frontend sends (checked by the typecheck)', () => {
    const requests: RequestChecks[number] = true;
    expect(requests).toBe(true);
  });

  it('shared payloads do not declare private fields (checked by the typecheck)', () => {
    const privacy: PrivacyChecks[number] = true;
    expect(privacy).toBe(true);
  });
});
