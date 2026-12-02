import { apiUpload, http } from './client';
import type {
  AcceptInvitationInput,
  ApplicationEvent,
  ApplyInput,
  AssistantChatInput,
  AssistantReply,
  AuthUser,
  ChangePasswordInput,
  Certificate,
  CompanyApplicant,
  CompanyDashboard,
  CompanyDetails,
  CompanyInvitation,
  CompanyInvitationList,
  CompanyInvitationQuery,
  CompanyProjectDetails,
  CompanyProjectRow,
  CompanyPublicProfile,
  CreateProjectInput,
  DeclineInput,
  DeclineInvitationInput,
  EndEngagementInput,
  InviteInput,
  LeaveProjectInput,
  LoginInput,
  MessageThread,
  MyApplication,
  MyApplicationsTab,
  MyInvitationsFilter,
  NotificationList,
  PageMeta,
  ProjectDetails,
  ProjectFilters,
  ProjectListQuery,
  ProjectStatus,
  ProjectSummary,
  RecommendedProject,
  RegisterInput,
  ReportMessageInput,
  RequestChangesInput,
  ReviewInput,
  SendMessageInput,
  ShortlistEntry,
  ShortlistInput,
  ShortlistMark,
  ShortlistQuery,
  SignedOutSessions,
  SkillPassport,
  StudentInvitation,
  StudentProfilePayload,
  StudentVisibility,
  SubmitDeliverablesInput,
  TalentCard,
  TalentFilters,
  TalentQuery,
  ThreadList,
  ThreadMessage,
  UpdateCompanyInput,
  UpdateProfileInput,
  UpdateProjectInput,
  UpdateVisibilityInput,
} from './types';

const id = (value: string) => encodeURIComponent(value);

export const authApi = {
  me: () => http.get<{ user: AuthUser }>('/api/auth/me').then((d) => d.user),
  login: (input: LoginInput) => http.post<{ user: AuthUser }>('/api/auth/login', input).then((d) => d.user),
  register: (input: RegisterInput) => http.post<{ user: AuthUser }>('/api/auth/register', input).then((d) => d.user),
  logout: () => http.post<{ ok: true }>('/api/auth/logout'),
  /** Keeps this session; every other device is signed out. */
  changePassword: (input: ChangePasswordInput) => http.post<SignedOutSessions>('/api/auth/password', input),
  logoutOthers: () => http.post<SignedOutSessions>('/api/auth/logout-others'),
};

export interface ProjectPage {
  readonly items: readonly ProjectSummary[];
  readonly meta: PageMeta;
}

export const projectsApi = {
  list: async (query: ProjectListQuery, signal?: AbortSignal): Promise<ProjectPage> => {
    const result = await http.getPage<ProjectSummary[]>('/api/projects', { ...query }, signal);
    return { items: result.data, meta: result.meta ?? { total: result.data.length, page: 1, limit: result.data.length } };
  },
  filters: () => http.get<ProjectFilters>('/api/projects/filters'),
  get: (projectId: string) => http.get<ProjectDetails>(`/api/projects/${id(projectId)}`),
  /** v0.0.2, students only: open listings that fit the student (score ≥ 40), best first; `limit` 1–12 (default 6). */
  recommended: (limit?: number) => http.get<RecommendedProject[]>('/api/projects/recommended', { limit }),
};

export const applicationsApi = {
  apply: (projectId: string, input: ApplyInput) =>
    http.post<{ application: MyApplication }>(`/api/projects/${id(projectId)}/applications`, input).then((d) => d.application),
  mine: (tab: MyApplicationsTab) => http.get<MyApplication[]>('/api/me/applications', { tab }),
  getMine: (applicationId: string) =>
    http.get<{ application: MyApplication }>(`/api/applications/${id(applicationId)}`).then((d) => d.application),
  getAsCompany: (applicationId: string) =>
    http.get<{ application: CompanyApplicant }>(`/api/applications/${id(applicationId)}`).then((d) => d.application),
  withdraw: (applicationId: string) =>
    http.post<{ application: MyApplication }>(`/api/applications/${id(applicationId)}/withdraw`).then((d) => d.application),
  submit: (applicationId: string, input: SubmitDeliverablesInput) =>
    http
      .post<{ application: MyApplication }>(`/api/applications/${id(applicationId)}/submission`, input)
      .then((d) => d.application),
  accept: (applicationId: string) =>
    http.post<{ applicant: CompanyApplicant }>(`/api/applications/${id(applicationId)}/accept`).then((d) => d.applicant),
  /** v0.0.2: the reason (0–500 chars) is optional and shown to the student; `decline(id)` still works. */
  decline: (applicationId: string, input: DeclineInput = {}) =>
    http.post<{ applicant: CompanyApplicant }>(`/api/applications/${id(applicationId)}/decline`, input).then((d) => d.applicant),
  review: (applicationId: string, input: ReviewInput) =>
    http.post<{ applicant: CompanyApplicant }>(`/api/applications/${id(applicationId)}/review`, input).then((d) => d.applicant),
  /** v0.0.2 (company): `submitted` → `in_progress` with a note (10–2000 chars); at most 2 rounds. */
  requestChanges: (applicationId: string, input: RequestChangesInput) =>
    http
      .post<{ applicant: CompanyApplicant }>(`/api/applications/${id(applicationId)}/request-changes`, input)
      .then((d) => d.applicant),
  /** v0.0.2 (company): ends an `in_progress` engagement (→ `declined`); the reason (10–500 chars) is required. */
  end: (applicationId: string, input: EndEngagementInput) =>
    http.post<{ applicant: CompanyApplicant }>(`/api/applications/${id(applicationId)}/end`, input).then((d) => d.applicant),
  /** v0.0.2 (student): leaves an `in_progress` project (→ `withdrawn`); optional reason 0–500 chars. */
  leave: (applicationId: string, input: LeaveProjectInput = {}) =>
    http.post<{ application: MyApplication }>(`/api/applications/${id(applicationId)}/leave`, input).then((d) => d.application),
  /** v0.0.2: activity timeline, oldest first (student owner or owning company). */
  events: (applicationId: string) => http.get<ApplicationEvent[]>(`/api/applications/${id(applicationId)}/events`),
};

export const companyApi = {
  dashboard: () => http.get<CompanyDashboard>('/api/company/dashboard'),
  projects: () => http.get<CompanyProjectRow[]>('/api/company/projects'),
  createProject: (input: CreateProjectInput) =>
    http.post<{ project: ProjectDetails }>('/api/company/projects', input).then((d) => d.project),
  project: (projectId: string) => http.get<CompanyProjectDetails>(`/api/company/projects/${id(projectId)}`),
  setProjectStatus: (projectId: string, status: ProjectStatus) =>
    http.patch<{ project: ProjectDetails }>(`/api/company/projects/${id(projectId)}`, { status }).then((d) => d.project),
  /** v0.0.2: status and/or a new deadline (after today); `declinePending` only together with status 'closed'. */
  updateProject: (projectId: string, input: UpdateProjectInput) =>
    http.patch<{ project: ProjectDetails }>(`/api/company/projects/${id(projectId)}`, input).then((d) => d.project),
  updateProfile: (input: UpdateCompanyInput) =>
    http.patch<{ company: CompanyDetails }>('/api/company/profile', input).then((d) => d.company),
  /** v0.0.2 (Wave 2): company logo, same rules as the profile photo (PNG/JPEG/WebP, max 2 MB, never SVG). */
  uploadLogo: (file: Blob) => apiUpload<{ logoUrl: string }>('/api/company/logo', file).then((d) => d.logoUrl),
  removeLogo: () => http.delete<{ logoUrl: null }>('/api/company/logo'),
};

export const studentsApi = {
  myProfile: () => http.get<StudentProfilePayload>('/api/me/profile'),
  updateMyProfile: (input: UpdateProfileInput) => http.patch<StudentProfilePayload>('/api/me/profile', input),
  profile: (studentId: string) => http.get<StudentProfilePayload>(`/api/students/${id(studentId)}/profile`),
  myPassport: () => http.get<SkillPassport>('/api/me/passport'),
  passport: (studentId: string) => http.get<SkillPassport>(`/api/students/${id(studentId)}/passport`),
  /** v0.0.2: discoverability, profile visibility, GPA and availability. Omitted fields keep their value. */
  updateVisibility: (input: UpdateVisibilityInput) =>
    http.patch<{ visibility: StudentVisibility }>('/api/me/visibility', input).then((d) => d.visibility),
  /** v0.0.2: idempotent; the company can no longer find, invite or message the student. */
  blockCompany: (companyId: string) =>
    http.put<{ visibility: StudentVisibility }>(`/api/me/blocks/${id(companyId)}`).then((d) => d.visibility),
  unblockCompany: (companyId: string) =>
    http.delete<{ visibility: StudentVisibility }>(`/api/me/blocks/${id(companyId)}`).then((d) => d.visibility),
};

/** Profile photo for the signed-in user (students and company users). PNG/JPEG/WebP, max 2 MB. */
export const accountApi = {
  uploadAvatar: (file: Blob) => apiUpload<{ avatarUrl: string }>('/api/me/avatar', file).then((d) => d.avatarUrl),
  removeAvatar: () => http.delete<{ avatarUrl: null }>('/api/me/avatar'),
};

/** Upload limits live in lib/imageFile (no network deps); re-exported here for existing imports. */
export { AVATAR_TYPES, MAX_AVATAR_BYTES } from '../lib/imageFile';

export const notificationsApi = {
  list: () => http.get<NotificationList>('/api/notifications'),
  readAll: () => http.post<{ unreadCount: number }>('/api/notifications/read-all'),
  /** v0.0.2: marks one notification read (404 when it is not yours). */
  read: (notificationId: string) => http.post<{ unreadCount: number }>(`/api/notifications/${id(notificationId)}/read`),
};

/** Any signed-in user; 20 requests / 10 min. 503 when the server has no model or the free quota is used up. */
export const assistantApi = {
  chat: (input: AssistantChatInput) => http.post<AssistantReply>('/api/assistant/chat', input).then((d) => d.reply),
};

// ===================== v0.0.2 =====================

export interface TalentPage {
  readonly items: readonly TalentCard[];
  readonly meta: PageMeta;
}

/** Company role only. Every talent/shortlist route shares a per-user limit (120 requests / 15 min). */
export const talentApi = {
  search: async (query: TalentQuery, signal?: AbortSignal): Promise<TalentPage> => {
    const result = await http.getPage<TalentCard[]>('/api/company/talent', { ...query }, signal);
    return { items: result.data, meta: result.meta ?? { total: result.data.length, page: 1, limit: result.data.length } };
  },
  filters: () => http.get<TalentFilters>('/api/company/talent/filters'),
};

/** The company's private shortlist. Tags for the filter UI are derived on the client from `list()` or `marks()`. */
export const shortlistApi = {
  list: (query: ShortlistQuery = {}) => http.get<ShortlistEntry[]>('/api/company/shortlist', { ...query }),
  /** One row per shortlisted student: drives the bookmark toggle and "Your note" everywhere. */
  marks: () => http.get<ShortlistMark[]>('/api/company/shortlist/marks'),
  /** Idempotent upsert; omitted fields keep their value. */
  save: (studentId: string, input: ShortlistInput = {}) =>
    http.put<{ entry: ShortlistMark }>(`/api/company/shortlist/${id(studentId)}`, input).then((d) => d.entry),
  /** Idempotent. */
  remove: (studentId: string) => http.delete<{ ok: true }>(`/api/company/shortlist/${id(studentId)}`),
};

export const invitationsApi = {
  /** Company: invite a student to one of its open projects (201, also when a cancelled/expired one is reopened). */
  invite: (projectId: string, input: InviteInput) =>
    http
      .post<{ invitation: CompanyInvitation }>(`/api/company/projects/${id(projectId)}/invitations`, input)
      .then((d) => d.invitation),
  /** Company: its invitations plus quota; with `studentId` also the projects the InviteModal must disable. */
  companyList: (query: CompanyInvitationQuery = {}) => http.get<CompanyInvitationList>('/api/company/invitations', { ...query }),
  cancel: (invitationId: string) =>
    http.post<{ invitation: CompanyInvitation }>(`/api/company/invitations/${id(invitationId)}/cancel`).then((d) => d.invitation),
  /** Student: pending first, then the rest. */
  mine: (status: MyInvitationsFilter = 'all') => http.get<StudentInvitation[]>('/api/me/invitations', { status }),
  /** Student: "Accept & start" creates the application directly as `in_progress`. */
  accept: (invitationId: string, input: AcceptInvitationInput = {}) =>
    http.post<{ application: MyApplication }>(`/api/invitations/${id(invitationId)}/accept`, input).then((d) => d.application),
  decline: (invitationId: string, input: DeclineInvitationInput = {}) =>
    http.post<{ invitation: StudentInvitation }>(`/api/invitations/${id(invitationId)}/decline`, input).then((d) => d.invitation),
};

/** Conversations: one thread per application, between the student and the owning company. */
export const messagesApi = {
  threads: () => http.get<ThreadList>('/api/messages/threads'),
  /** `after` (ISO) returns only newer messages, for polling. */
  thread: (applicationId: string, after?: string) =>
    http.get<MessageThread>(`/api/applications/${id(applicationId)}/messages`, { after }),
  send: (applicationId: string, input: SendMessageInput) =>
    http.post<{ message: ThreadMessage }>(`/api/applications/${id(applicationId)}/messages`, input).then((d) => d.message),
  /** Also marks the thread's message notification read. */
  markRead: (applicationId: string) => http.post<{ ok: true }>(`/api/applications/${id(applicationId)}/messages/read`),
  /** Idempotent per reporter. */
  report: (messageId: string, input: ReportMessageInput) =>
    http.post<{ ok: true }>(`/api/messages/${id(messageId)}/report`, input),
};

/** Public company page (Wave 2). */
export const companyPublicApi = {
  get: (companyId: string) => http.get<CompanyPublicProfile>(`/api/companies/${id(companyId)}`),
};

/** Public certificates (Wave 2): 12-character codes, 0–9 and A–F, case-insensitive. */
export const certificatesApi = {
  get: (code: string) => http.get<Certificate>(`/api/certificates/${id(code)}`),
};
