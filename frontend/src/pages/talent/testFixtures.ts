import type { TalentPage } from '../../api/endpoints';
import type {
  CompanyInvitation,
  CompanyInvitationList,
  CompanyProjectRow,
  ShortlistEntry,
  ShortlistMark,
  TalentCard,
} from '../../api/types';
import { emptySignals } from '../../test/fixtures';

/** Talent test data shaped like the seed (Alex Mercer, Emily Stone, Stripe's UI Redesign). */

export const ALEX_ID = '11111111-1111-4111-8111-111111111111';
export const EMILY_ID = '22222222-2222-4222-8222-222222222222';
export const PROJECT_ID = '33333333-3333-4333-8333-333333333333';

export function makeCard(overrides: Partial<TalentCard> = {}, id = ALEX_ID, fullName = 'Alex Mercer'): TalentCard {
  return {
    student: { id, fullName, avatarUrl: null, headline: 'Frontend & data viz', university: 'Stanford University', skills: ['React', 'D3.js'] },
    signals: emptySignals({
      stats: { completedProjects: 3, verifiedSkills: 2, averageRating: 4.9 },
      topVerifiedSkills: [{ name: 'React & TypeScript', projectCount: 3, matchPercent: 90 }],
      availability: { weeklyHours: 10, availableFrom: null },
      location: 'Stanford, CA',
    }),
    relation: { invitation: null, application: null },
    ...overrides,
  };
}

export function talentPage(items: readonly TalentCard[], total = items.length): TalentPage {
  return { items, meta: { total, page: 1, limit: 12 } };
}

export function makeMark(overrides: Partial<ShortlistMark> = {}): ShortlistMark {
  return { studentId: ALEX_ID, note: '', tags: [], updatedAt: '2026-09-25T10:00:00.000Z', ...overrides };
}

export function makeEntry(card: TalentCard, overrides: Partial<Pick<ShortlistEntry, 'note' | 'tags'>> = {}): ShortlistEntry {
  return { ...card, note: '', tags: [], addedAt: '2026-09-25T10:00:00.000Z', updatedAt: '2026-09-25T10:00:00.000Z', ...overrides };
}

export function makeProjectRow(overrides: Partial<CompanyProjectRow> = {}): CompanyProjectRow {
  return {
    id: PROJECT_ID,
    title: 'UI Redesign for Mobile E-Commerce checkout flow',
    deadline: '2026-10-15',
    status: 'open',
    applicantCount: 3,
    pendingCount: 1,
    submittedCount: 0,
    isExpired: false,
    ...overrides,
  };
}

export function makeInvitation(overrides: Partial<CompanyInvitation> = {}): CompanyInvitation {
  return {
    id: '44444444-4444-4444-8444-444444444444',
    status: 'pending',
    message: 'We would love a second designer on the checkout redesign.',
    createdAt: '2026-09-22T11:00:00.000Z',
    respondedAt: null,
    expiresOn: '2026-10-06',
    declineReason: null,
    student: makeCard().student,
    project: { id: PROJECT_ID, title: 'UI Redesign for Mobile E-Commerce checkout flow' },
    applicationId: null,
    ...overrides,
  };
}

export function invitationList(items: readonly CompanyInvitation[]): CompanyInvitationList {
  return { items, quota: { pending: items.filter((item) => item.status === 'pending').length, limit: 30, sentLast24h: 1, dailyLimit: null }, unavailableProjects: [] };
}
