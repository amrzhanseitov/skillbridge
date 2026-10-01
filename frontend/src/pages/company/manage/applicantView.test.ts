import { describe, expect, it } from 'vitest';
import { emptySignals, makeMatch, skillMatch } from '../../../test/fixtures';
import { applicant } from '../testFixtures';
import {
  applyApplicantView,
  hasVerifiedProjectSkill,
  readApplicantView,
  sortApplicants,
  writeApplicantView,
} from './applicantView';
import { applicantStatus, signalsSummary } from './applicantDisplay';

const withMatch = (id: string, score: number | null, rating: number | null = null, verified = false) =>
  applicant({
    id,
    signals: emptySignals({
      match:
        score === null ? null : makeMatch(score, [skillMatch('Figma', verified ? 'verified' : 'self_reported')]),
      stats: { completedProjects: rating === null ? 0 : 2, verifiedSkills: verified ? 1 : 0, averageRating: rating },
    }),
  });

describe('readApplicantView / writeApplicantView', () => {
  it('reads sort and verified from the URL, defaulting to the server order', () => {
    expect(readApplicantView(new URLSearchParams(''))).toEqual({ sort: 'newest', verifiedOnly: false });
    expect(readApplicantView(new URLSearchParams('sort=match&verified=1'))).toEqual({ sort: 'match', verifiedOnly: true });
    expect(readApplicantView(new URLSearchParams('sort=rating&verified=true'))).toEqual({ sort: 'rating', verifiedOnly: false });
    expect(readApplicantView(new URLSearchParams('sort=bogus'))).toEqual({ sort: 'newest', verifiedOnly: false });
  });

  it('writes only non-default values and keeps other params', () => {
    const base = new URLSearchParams('tab=x');
    expect(writeApplicantView(base, { sort: 'match', verifiedOnly: true }).toString()).toBe('tab=x&sort=match&verified=1');
    expect(writeApplicantView(new URLSearchParams('sort=match&verified=1'), { sort: 'newest', verifiedOnly: false }).toString()).toBe('');
    expect(base.toString()).toBe('tab=x');
  });
});

describe('sortApplicants', () => {
  const list = [
    withMatch('a', 40, 4.2),
    withMatch('b', 90, null),
    withMatch('c', 40, 4.9),
    withMatch('d', null, 4.9),
    withMatch('e', 90, 3.1),
  ];

  it('keeps the server order for "newest"', () => {
    expect(sortApplicants(list, 'newest').map((item) => item.id)).toEqual(['a', 'b', 'c', 'd', 'e']);
  });

  it('sorts by best match, keeping server order within ties and unscored applicants last', () => {
    expect(sortApplicants(list, 'match').map((item) => item.id)).toEqual(['b', 'e', 'a', 'c', 'd']);
  });

  it('sorts by highest rating, keeping server order within ties and unrated applicants last', () => {
    expect(sortApplicants(list, 'rating').map((item) => item.id)).toEqual(['c', 'd', 'a', 'e', 'b']);
  });

  it('never mutates the input', () => {
    const copy = [...list];
    sortApplicants(list, 'match');
    expect(list).toEqual(copy);
  });
});

describe('verified only', () => {
  it('keeps applicants with at least one verified project skill, in the chosen order', () => {
    const list = [withMatch('a', 40, 4, true), withMatch('b', 90), withMatch('c', 60, 5, true), withMatch('d', null)];
    expect(hasVerifiedProjectSkill(list[0]!)).toBe(true);
    expect(hasVerifiedProjectSkill(list[3]!)).toBe(false);
    expect(applyApplicantView(list, { sort: 'match', verifiedOnly: true }).map((item) => item.id)).toEqual(['c', 'a']);
    expect(applyApplicantView(list, { sort: 'newest', verifiedOnly: false })).toHaveLength(4);
  });
});

describe('applicantStatus', () => {
  it('reads "Ended" / "Left" for work that stopped after it started', () => {
    const started = '2026-09-01T10:00:00.000Z';
    expect(applicantStatus(applicant({ status: 'declined', acceptedAt: started })).label).toBe('Ended');
    expect(applicantStatus(applicant({ status: 'withdrawn', acceptedAt: started })).label).toBe('Left');
    expect(applicantStatus(applicant({ status: 'declined' })).label).toBe('Declined');
    expect(applicantStatus(applicant({ status: 'applied' })).label).toBe('Reviewing');
    expect(applicantStatus(applicant({ status: 'submitted' })).label).toBe('Needs Review');
  });
});

describe('signalsSummary', () => {
  it('builds "★ 4.8 · 3 verified projects · 10 h/week"', () => {
    const signals = emptySignals({
      stats: { completedProjects: 3, verifiedSkills: 4, averageRating: 4.8 },
      availability: { weeklyHours: 10, availableFrom: null },
    });
    expect(signalsSummary(signals)).toEqual(['★ 4.8', '3 verified projects', '10 h/week']);
    expect(
      signalsSummary(emptySignals({ stats: { completedProjects: 1, verifiedSkills: 1, averageRating: 5 } })),
    ).toEqual(['★ 5.0', '1 verified project']);
    expect(signalsSummary(emptySignals())).toEqual(['No verified projects yet']);
  });
});
