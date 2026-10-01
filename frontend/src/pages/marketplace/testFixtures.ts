import type { ProjectPage } from '../../api/endpoints';
import type { ProjectSummary } from '../../api/types';

/** Test data shaped like the seed (first Figma card). */
export function makeSummary(overrides: Partial<ProjectSummary> = {}): ProjectSummary {
  return {
    id: 'p-stripe-ui',
    title: 'UI Redesign for Mobile E-Commerce checkout flow',
    category: 'Design / UX Research',
    skills: ['Figma', 'Mobile UI', 'User Testing', 'Interactive Prototyping'],
    durationWeeks: 4,
    deadline: '2026-10-15',
    workFormat: 'remote',
    location: '',
    isPaid: true,
    stipendUsd: 1200,
    status: 'open',
    createdAt: '2026-09-20T10:00:00.000Z',
    company: { id: 'c-stripe', name: 'Stripe', logoUrl: null, isVerified: true, industry: 'Financial Technology' },
    ...overrides,
  };
}

export function pageOf(items: readonly ProjectSummary[], meta: Partial<ProjectPage['meta']> = {}): ProjectPage {
  return { items, meta: { total: items.length, page: 1, limit: 12, ...meta } };
}

export function manySummaries(count: number, prefix = 'p'): ProjectSummary[] {
  return Array.from({ length: count }, (_, index) =>
    makeSummary({ id: `${prefix}-${index + 1}`, title: `Project ${prefix}-${index + 1}` }),
  );
}
