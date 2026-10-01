import type { MyApplication, ProjectDetails } from '../../api/types';
import { BRAND_DEFAULTS, WORKFLOW_DEFAULTS } from '../../test/fixtures';
import { companyUser } from '../../test/render';

export const PROJECT_ID = '11111111-1111-4111-8111-111111111111';

/** Figma project-details data; the company is owned by the `companyUser` test fixture. */
export function makeProject(overrides: Partial<ProjectDetails> = {}): ProjectDetails {
  return {
    id: PROJECT_ID,
    title: 'UI Redesign for Mobile E-Commerce checkout flow',
    category: 'Design / UX Research',
    skills: ['Figma', 'Mobile UI', 'User Testing', 'Interactive Prototyping'],
    durationWeeks: 4,
    deadline: '2099-10-15',
    workFormat: 'remote',
    location: '',
    isPaid: true,
    stipendUsd: 1200,
    status: 'open',
    createdAt: '2026-09-20T10:00:00.000Z',
    description: 'We are looking for a talented design student to completely rethink our mobile checkout experience.',
    deliverables: [
      'Competitor benchmark and audit of current checkout bottlenecks',
      'Low-fidelity wireframes of 3 alternative checkout layouts',
    ],
    applicantCount: 18,
    company: {
      id: companyUser.company?.id ?? 'company-stripe',
      name: 'Stripe',
      logoUrl: null,
      isVerified: true,
      industry: 'Financial Technology',
      description: 'Stripe is a financial infrastructure platform for the internet.',
      website: 'https://stripe.com',
      ...BRAND_DEFAULTS,
    },
    myApplication: null,
    match: null,
    myInvitation: null,
    ...overrides,
  };
}

export function makeApplication(project: ProjectDetails, motivation = ''): MyApplication {
  return {
    ...WORKFLOW_DEFAULTS,
    id: 'application-1',
    status: 'applied',
    motivation,
    createdAt: '2026-09-24T10:00:00.000Z',
    updatedAt: '2026-09-24T10:00:00.000Z',
    project,
    submission: null,
    review: null,
  };
}
