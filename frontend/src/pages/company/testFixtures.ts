/** Test data builders for the company pages (mirrors the Figma/seed data). Only imported by tests. */
import type {
  CompanyDashboard,
  CompanyDetails,
  CompanyProjectDetails,
  CompanyProjectRow,
  ProjectDetails,
  RankedApplicant,
} from '../../api/types';
import { addDaysIso } from '../../lib/dates';
import { todayIso } from '../../lib/format';
import { BRAND_DEFAULTS, emptySignals, WORKFLOW_DEFAULTS } from '../../test/fixtures';

/** A calendar date `days` from today (YYYY-MM-DD), so fixtures never expire. */
export function daysFromToday(days: number): string {
  return addDaysIso(todayIso(), days);
}

export const stripe: CompanyDetails = {
  id: '00000000-0000-4000-8000-0000000000c1',
  name: 'Stripe',
  logoUrl: null,
  isVerified: true,
  industry: 'Financial Technology',
  description: 'Stripe is a financial infrastructure platform for the internet.',
  website: 'https://stripe.com',
  ...BRAND_DEFAULTS,
};

export function projectDetails(overrides: Partial<ProjectDetails> = {}): ProjectDetails {
  return {
    id: 'project-1',
    title: 'UI Redesign for Mobile E-Commerce checkout flow',
    category: 'Design / UX Research',
    skills: ['Figma', 'Mobile UI', 'User Testing'],
    durationWeeks: 4,
    deadline: daysFromToday(19),
    workFormat: 'remote',
    location: '',
    isPaid: true,
    stipendUsd: 1200,
    status: 'open',
    createdAt: '2026-09-01T10:00:00.000Z',
    description: 'We are looking for a talented design student to rethink our mobile checkout experience.',
    deliverables: ['Competitor benchmark', 'Interactive Figma prototype'],
    applicantCount: 18,
    company: stripe,
    myApplication: null,
    match: null,
    myInvitation: null,
    ...overrides,
  };
}

/** A ranked applicant (assignable wherever a CompanyApplicant is expected). */
export function applicant(overrides: Partial<RankedApplicant> = {}): RankedApplicant {
  return {
    ...WORKFLOW_DEFAULTS,
    id: 'application-1',
    status: 'applied',
    motivation: 'I love checkout flows and have redesigned two of them for student startups.',
    createdAt: '2026-09-22T10:00:00.000Z',
    updatedAt: '2026-09-22T10:00:00.000Z',
    student: {
      id: 'student-1',
      fullName: 'Johnathan Higgins',
      avatarUrl: null,
      headline: 'Product design student',
      university: 'UC Berkeley',
      skills: ['Figma', 'User Research', 'Tailwind'],
    },
    project: { id: 'project-1', title: 'UI Redesign for Mobile E-Commerce checkout flow', skills: ['Figma', 'Mobile UI', 'User Testing'] },
    submission: null,
    review: null,
    signals: emptySignals(),
    ...overrides,
  };
}

export const johnathan = applicant();

export const emily = applicant({
  id: 'application-2',
  student: {
    id: 'student-2',
    fullName: 'Emily Zhao',
    avatarUrl: null,
    headline: 'Full-stack developer',
    university: 'Georgia Tech',
    skills: ['React', 'TypeScript', 'Node.js'],
  },
  project: { id: 'project-7', title: 'Customer Success Automation Workflow Map', skills: ['Zapier', 'Process Mapping'] },
});

export function projectRow(overrides: Partial<CompanyProjectRow> = {}): CompanyProjectRow {
  return {
    id: 'project-1',
    title: 'UI Redesign for Mobile E-Commerce checkout flow',
    deadline: '2026-10-15',
    status: 'open',
    applicantCount: 18,
    pendingCount: 1,
    submittedCount: 2,
    isExpired: false,
    ...overrides,
  };
}

export function dashboard(overrides: Partial<CompanyDashboard> = {}): CompanyDashboard {
  return {
    company: stripe,
    stats: { activeListings: 2, totalApplications: 22, completedVerifications: 14 },
    activeProjects: [
      projectRow(),
      projectRow({
        id: 'project-7',
        title: 'Customer Success Automation Workflow Map',
        deadline: '2026-10-28',
        applicantCount: 4,
        pendingCount: 1,
        submittedCount: 0,
      }),
    ],
    recentApplicants: [johnathan, emily],
    reviewQueue: [],
    ...overrides,
  };
}

export function companyProject(overrides: Partial<CompanyProjectDetails> = {}): CompanyProjectDetails {
  return { project: projectDetails(), applicants: [johnathan], ...overrides };
}
