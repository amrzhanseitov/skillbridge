/** DTO builders for the invitation widget tests. Only imported by tests. */
import type {
  CompanyInvitation,
  CompanyInvitationList,
  CompanyProjectRow,
  InvitationQuota,
  MyApplication,
  ProjectDetails,
  StudentInvitation,
} from '../../api/types';
import { BRAND_DEFAULTS, makeMatch, skillMatch, WORKFLOW_DEFAULTS } from '../../test/fixtures';
import { addDaysIso } from '../../lib/dates';
import { todayIso } from '../../lib/format';

export const STUDENT_ID = '00000000-0000-4000-8000-0000000000a1';
export const PROJECT_ID = '00000000-0000-4000-8000-0000000000b1';
export const OTHER_PROJECT_ID = '00000000-0000-4000-8000-0000000000b2';
export const INVITATION_ID = '00000000-0000-4000-8000-0000000000d1';
export const APPLICATION_ID = '00000000-0000-4000-8000-0000000000e1';

export const fromToday = (days: number): string => addDaysIso(todayIso(), days);

const STRIPE = { id: '00000000-0000-4000-8000-0000000000c1', name: 'Stripe', logoUrl: null, isVerified: true, industry: 'Fintech' };

export function makeStudentInvitation(overrides: Partial<StudentInvitation> = {}): StudentInvitation {
  return {
    id: INVITATION_ID,
    status: 'pending',
    message: 'Hi Amir, we loved your checkout audit. See https://example.com/brief',
    createdAt: new Date().toISOString(),
    respondedAt: null,
    expiresOn: fromToday(14),
    invitedBy: { fullName: 'Sarah Chen', avatarUrl: null },
    project: {
      id: PROJECT_ID,
      title: 'Customer Success Automation Workflow Map',
      category: 'Operations',
      skills: ['Python', 'Zapier'],
      durationWeeks: 3,
      deadline: fromToday(30),
      workFormat: 'remote',
      location: '',
      isPaid: true,
      stipendUsd: 900,
      status: 'open',
      createdAt: new Date().toISOString(),
      company: STRIPE,
      deliverables: ['Workflow map'],
    },
    match: makeMatch(70, [skillMatch('Python', 'verified', 2, 4.8), skillMatch('Zapier', 'missing')]),
    applicationId: null,
    ...overrides,
  };
}

export function unverified(invitation: StudentInvitation): StudentInvitation {
  return { ...invitation, project: { ...invitation.project, company: { ...invitation.project.company, isVerified: false } } };
}

export function makeMyApplication(overrides: Partial<MyApplication> = {}): MyApplication {
  const invitation = makeStudentInvitation();
  return {
    ...WORKFLOW_DEFAULTS,
    id: APPLICATION_ID,
    status: 'in_progress',
    motivation: '',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    project: { ...invitation.project },
    submission: null,
    review: null,
    source: 'invitation',
    acceptedAt: new Date().toISOString(),
    dueDate: fromToday(21),
    ...overrides,
  };
}

export function makeProjectRow(overrides: Partial<CompanyProjectRow> = {}): CompanyProjectRow {
  return {
    id: PROJECT_ID,
    title: 'Customer Success Automation Workflow Map',
    deadline: fromToday(30),
    status: 'open',
    applicantCount: 0,
    pendingCount: 0,
    submittedCount: 0,
    isExpired: false,
    ...overrides,
  };
}

export const QUOTA: InvitationQuota = { pending: 2, limit: 30, sentLast24h: 2, dailyLimit: null };

export function makeCompanyList(overrides: Partial<CompanyInvitationList> = {}): CompanyInvitationList {
  return { items: [], quota: QUOTA, unavailableProjects: [], ...overrides };
}

export function makeCompanyInvitation(overrides: Partial<CompanyInvitation> = {}): CompanyInvitation {
  return {
    id: INVITATION_ID,
    status: 'pending',
    message: 'Hi Alex, join our checkout redesign.',
    createdAt: new Date().toISOString(),
    respondedAt: null,
    expiresOn: fromToday(14),
    declineReason: null,
    student: {
      id: STUDENT_ID,
      fullName: 'Alex Mercer',
      avatarUrl: null,
      headline: 'Frontend engineer',
      university: 'MIT',
      skills: ['React'],
    },
    project: { id: PROJECT_ID, title: 'UI Redesign' },
    applicationId: null,
    ...overrides,
  };
}

export type BannerProject = Pick<ProjectDetails, 'id' | 'title' | 'company' | 'myInvitation'> &
  Partial<Pick<ProjectDetails, 'myApplication'>>;

export function makeBannerProject(overrides: Partial<BannerProject> = {}): BannerProject {
  return {
    id: PROJECT_ID,
    title: 'Customer Success Automation Workflow Map',
    company: { ...STRIPE, description: 'Payments', website: 'https://stripe.com', ...BRAND_DEFAULTS },
    myInvitation: {
      id: INVITATION_ID,
      message: 'Hi Amir, we would love your help.',
      createdAt: new Date().toISOString(),
      expiresOn: fromToday(10),
      invitedBy: { fullName: 'Sarah Chen', avatarUrl: null },
    },
    ...overrides,
  };
}
