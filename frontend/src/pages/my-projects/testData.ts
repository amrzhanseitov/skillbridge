/** Test fixtures for the My Projects page (mirrors the Figma rows). Only imported by *.test.tsx files. */
import type { ApplicationStatus, CompanySummary, MyApplication, ProjectDetails, ProjectSummary } from '../../api/types';
import { BRAND_DEFAULTS, TEST_CERTIFICATE_CODE, WORKFLOW_DEFAULTS } from '../../test/fixtures';

export function makeCompany(name: string, overrides: Partial<CompanySummary> = {}): CompanySummary {
  return { id: `company-${name.toLowerCase()}`, name, logoUrl: null, isVerified: true, industry: 'Technology', ...overrides };
}

interface ProjectSeed {
  readonly id: string;
  readonly title: string;
  readonly company: string;
  readonly deadline: string;
}

export function makeProject({ id, title, company, deadline }: ProjectSeed): ProjectSummary {
  return {
    id,
    title,
    category: 'Engineering',
    skills: ['React', 'TypeScript'],
    durationWeeks: 4,
    deadline,
    workFormat: 'remote',
    location: '',
    isPaid: true,
    stipendUsd: 1200,
    status: 'open',
    createdAt: '2026-09-01T09:00:00.000Z',
    company: makeCompany(company),
  };
}

export function makeApplication(
  id: string,
  status: ApplicationStatus,
  project: ProjectSummary,
  overrides: Partial<MyApplication> = {},
): MyApplication {
  return {
    ...WORKFLOW_DEFAULTS,
    id,
    status,
    motivation: 'I would love to work on this.',
    createdAt: '2026-09-10T09:00:00.000Z',
    updatedAt: '2026-09-20T09:00:00.000Z',
    project,
    submission: null,
    review: null,
    ...overrides,
  };
}

export const stripeProject = makeProject({
  id: 'project-stripe',
  title: 'UI Redesign for Mobile E-Commerce checkout flow',
  company: 'Stripe',
  deadline: '2026-10-15',
});

export const inProgressApp = makeApplication('app-in-progress', 'in_progress', stripeProject);

export const appliedApp = makeApplication(
  'app-applied',
  'applied',
  makeProject({ id: 'project-vercel', title: 'Automated Regression Test Suite Scripting', company: 'Vercel', deadline: '2026-10-25' }),
);

export const submittedApp = makeApplication(
  'app-submitted',
  'submitted',
  makeProject({ id: 'project-brex', title: 'Financial Dashboard Data Visualization', company: 'Brex', deadline: '2026-10-22' }),
  {
    submission: {
      linkUrl: 'https://github.com/amir-zh/brex-dashboard-viz',
      notes: 'Interactive D3 dashboard with drill-down charts.',
      submittedAt: '2026-09-20T12:00:00.000Z',
    },
  },
);

export const completedApp = makeApplication(
  'app-completed',
  'completed',
  makeProject({ id: 'project-supabase', title: 'Developer Documentation & API Auditing', company: 'Supabase', deadline: '2026-10-20' }),
  {
    review: {
      rating: 4.8,
      feedback: 'Remarkable accuracy and clean documentation formatting.',
      verifiedSkills: ['Technical Writing'],
      createdAt: '2026-10-01T12:00:00.000Z',
      certificateCode: TEST_CERTIFICATE_CODE,
    },
  },
);

export const declinedApp = makeApplication(
  'app-declined',
  'declined',
  makeProject({ id: 'project-linear', title: 'Customer Support Sentiment Analysis Engine', company: 'Linear', deadline: '2026-11-01' }),
);

export const allApps: readonly MyApplication[] = [inProgressApp, appliedApp, submittedApp, completedApp, declinedApp];

export function makeProjectDetails(project: ProjectSummary, deliverables: readonly string[]): ProjectDetails {
  return {
    ...project,
    description: 'Project description.',
    deliverables,
    applicantCount: 3,
    company: { ...project.company, description: 'Company description.', website: 'https://example.com', ...BRAND_DEFAULTS },
    myApplication: null,
    match: null,
    myInvitation: null,
  };
}

// ---------- v0.0.2 workflow rows ----------

export const CHANGE_NOTE = 'Please add the mobile breakpoints. Spec: https://example.com/spec';

/** Back in progress after the first change request, with the previous submission kept. */
export const changesRequestedApp = makeApplication('app-changes', 'in_progress', stripeProject, {
  acceptedAt: '2026-09-12T09:00:00.000Z',
  dueDate: '2026-10-12',
  revisionCount: 1,
  lastChangeRequest: { note: CHANGE_NOTE, requestedAt: '2026-09-24T10:00:00.000Z' },
  submission: {
    linkUrl: 'https://github.com/amir-zh/checkout-redesign',
    notes: 'Prototype and research notes.',
    submittedAt: '2026-09-22T12:00:00.000Z',
  },
});

export const feedbackDeclinedApp: MyApplication = {
  ...declinedApp,
  decisionReason: 'We went with a candidate who has more Python experience.',
};

/** Ended by the company after the work started ("Ended"). */
export const endedApp = makeApplication(
  'app-ended',
  'declined',
  makeProject({ id: 'project-notion', title: 'Onboarding Email Sequence', company: 'Notion', deadline: '2026-10-30' }),
  { acceptedAt: '2026-09-05T09:00:00.000Z', dueDate: '2026-10-03', decisionReason: 'The scope changed and we paused it.' },
);

/** Left by the student after the work started ("Left"). */
export const leftApp = makeApplication(
  'app-left',
  'withdrawn',
  makeProject({ id: 'project-figma', title: 'Plugin Usage Analytics', company: 'Figma', deadline: '2026-11-05' }),
  { acceptedAt: '2026-09-06T09:00:00.000Z', dueDate: '2026-10-04' },
);

/** Started from an invitation ("Accept & start"). */
export const invitedApp = makeApplication(
  'app-invited',
  'in_progress',
  makeProject({ id: 'project-cs', title: 'Customer Success Automation Workflow Map', company: 'Stripe', deadline: '2026-10-28' }),
  { source: 'invitation', acceptedAt: '2026-09-25T09:00:00.000Z', dueDate: '2026-10-23' },
);
