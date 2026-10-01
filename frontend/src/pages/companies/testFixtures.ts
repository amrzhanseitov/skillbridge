/** Test data for the public company page (mirrors the seed's Stripe). Only imported by tests. */
import type { CompanyDetails, CompanyPublicProfile, CompanyReviewExcerpt, ProjectSummary } from '../../api/types';

export const COMPANY_ID = '00000000-0000-4000-8000-0000000000c1';

export const stripeDetails: CompanyDetails = {
  id: COMPANY_ID,
  name: 'Stripe',
  logoUrl: '/images/logos/stripe.png',
  isVerified: true,
  industry: 'Financial Technology',
  description: 'Stripe is a financial infrastructure platform for the internet.',
  website: 'https://www.stripe.com/jobs',
  tagline: 'Payments infrastructure for the internet',
  headquarters: 'San Francisco, CA',
  teamSize: '1000+',
};

export function openProject(overrides: Partial<ProjectSummary> = {}): ProjectSummary {
  return {
    id: 'project-ui',
    title: 'UI Redesign for Mobile E-Commerce checkout flow',
    category: 'Design / UX Research',
    skills: ['Figma', 'Mobile UI', 'User Testing'],
    durationWeeks: 4,
    deadline: '2099-10-15',
    workFormat: 'remote',
    location: '',
    isPaid: true,
    stipendUsd: 1200,
    status: 'open',
    createdAt: '2026-09-20T10:00:00.000Z',
    company: {
      id: COMPANY_ID,
      name: stripeDetails.name,
      logoUrl: stripeDetails.logoUrl,
      isVerified: true,
      industry: stripeDetails.industry,
    },
    ...overrides,
  };
}

export function reviewExcerpt(overrides: Partial<CompanyReviewExcerpt> = {}): CompanyReviewExcerpt {
  return {
    projectTitle: 'Checkout usability audit',
    rating: 4.8,
    excerpt: 'Excellent research and a polished prototype.',
    studentFirstName: 'Amir',
    completedAt: '2026-09-12T10:00:00.000Z',
    ...overrides,
  };
}

export function publicProfile(overrides: Partial<CompanyPublicProfile> = {}): CompanyPublicProfile {
  return {
    company: stripeDetails,
    stats: {
      openProjects: 2,
      projectsCompleted: 14,
      studentsVerified: 9,
      averageRatingGiven: 4.8,
      memberSince: '2025-03-04T09:00:00.000Z',
    },
    openProjects: [
      openProject(),
      openProject({ id: 'project-cs', title: 'Customer Success Automation Workflow Map', skills: ['Zapier'] }),
    ],
    recentReviews: [reviewExcerpt()],
    ...overrides,
  };
}
