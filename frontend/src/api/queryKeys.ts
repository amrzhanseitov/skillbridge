import type { QueryClient, QueryKey } from '@tanstack/react-query';
import type {
  CompanyInvitationQuery,
  MyApplicationsTab,
  MyInvitationsFilter,
  ProjectListQuery,
  ShortlistQuery,
  TalentQuery,
} from './types';

/**
 * TanStack Query keys. Invalidate by prefix, e.g. `queryClient.invalidateQueries({ queryKey: qk.applications })`
 * after any application mutation. After a v0.0.2 mutation use the matching `INVALIDATE` group (below).
 */
export const qk = {
  me: ['auth', 'me'] as const,
  projects: ['projects'] as const,
  projectList: (query: ProjectListQuery) => ['projects', 'list', query] as const,
  projectFilters: ['projects', 'filters'] as const,
  project: (projectId: string) => ['projects', 'detail', projectId] as const,
  applications: ['applications'] as const,
  myApplications: (tab: MyApplicationsTab) => ['applications', 'mine', tab] as const,
  application: (applicationId: string) => ['applications', 'detail', applicationId] as const,
  company: ['company'] as const,
  companyDashboard: ['company', 'dashboard'] as const,
  companyProjects: ['company', 'projects'] as const,
  companyProject: (projectId: string) => ['company', 'projects', projectId] as const,
  students: ['students'] as const,
  myProfile: ['students', 'me', 'profile'] as const,
  myPassport: ['students', 'me', 'passport'] as const,
  studentProfile: (studentId: string) => ['students', studentId, 'profile'] as const,
  studentPassport: (studentId: string) => ['students', studentId, 'passport'] as const,
  notifications: ['notifications'] as const,

  // ---------- v0.0.2 ----------
  /** Prefix of every Talent query (search, filters, shortlist). */
  talent: ['talent'] as const,
  talentSearch: (query: TalentQuery) => ['talent', 'search', query] as const,
  talentFilters: ['talent', 'filters'] as const,
  /** Prefix of the shortlist queries (entries and marks): invalidate only this after a shortlist change. */
  shortlist: ['talent', 'shortlist'] as const,
  shortlistEntries: (query: ShortlistQuery) => ['talent', 'shortlist', 'entries', query] as const,
  shortlistMarks: ['talent', 'shortlist', 'marks'] as const,
  /** Prefix of every invitation query (student and company side). */
  invitations: ['invitations'] as const,
  myInvitations: (status: MyInvitationsFilter) => ['invitations', 'mine', status] as const,
  companyInvitations: (query: CompanyInvitationQuery) => ['invitations', 'company', query] as const,
  /** Prefix of every conversation query. */
  messages: ['messages'] as const,
  messageThreads: ['messages', 'threads'] as const,
  thread: (applicationId: string) => ['messages', 'thread', applicationId] as const,
  /** Activity timeline; under `applications`, so workflow invalidation refreshes it too. */
  events: (applicationId: string) => ['applications', 'events', applicationId] as const,
  /** Under `projects`, so invalidating `qk.projects` refreshes recommendations too. */
  recommended: (limit: number) => ['projects', 'recommended', limit] as const,
  /** Prefix of the public company pages. */
  companies: ['companies'] as const,
  companyPublic: (companyId: string) => ['companies', companyId] as const,
  certificate: (code: string) => ['certificates', code.toUpperCase()] as const,
};

/**
 * What to invalidate after each kind of v0.0.2 mutation (docs/v002/critique.md §5). Every page stays consistent
 * without refetching more than needed: a shortlist toggle never refetches the Talent search (which spends the
 * company's rate-limit budget).
 */
export const INVALIDATE = {
  /** Shortlist add/remove/note/tags. */
  shortlist: [qk.shortlist],
  /** Invite, cancel, accept, decline (either side): relations in Talent, My Projects, project pages, the bell. */
  invitation: [qk.invitations, qk.talent, qk.company, qk.applications, qk.projects, qk.notifications],
  /** Sending a message. */
  messageSent: [qk.messages],
  /** Opening (reading) a thread also clears its message notification. */
  threadRead: [qk.messages, qk.notifications],
  /** Accept, decline, request changes, end, leave, submit, review: `canSend` and `myApplication` change too. */
  workflow: [qk.applications, qk.company, qk.students, qk.notifications, qk.projects, qk.messages],
  /** Visibility, availability, blocks. */
  visibility: [qk.students],
  /** Company logo or brand fields: the console, marketplace cards and the public page show them. */
  companyBrand: [qk.company, qk.projects, qk.companies, qk.me],
} as const satisfies Record<string, readonly QueryKey[]>;

export type InvalidationGroup = keyof typeof INVALIDATE;

/**
 * Invalidates every key of a group and resolves once the active queries have refetched, so a mutation's
 * `onSuccess` can return it and keep its button busy until the lists are fresh.
 */
export async function invalidateGroup(queryClient: QueryClient, group: InvalidationGroup): Promise<void> {
  await Promise.all(INVALIDATE[group].map((queryKey) => queryClient.invalidateQueries({ queryKey })));
}
