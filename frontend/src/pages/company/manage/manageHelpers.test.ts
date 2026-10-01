import { describe, expect, it } from 'vitest';
import { applicant } from '../testFixtures';
import { countApplicants, groupApplicants } from './applicantGrouping';
import {
  initialReviewForm,
  isLowRating,
  rateReview,
  serverReviewErrors,
  toggleSkill,
  toReviewInput,
  validateReview,
} from './reviewForm';

const review = {
  rating: 4.5,
  feedback: 'Great',
  verifiedSkills: ['Figma'],
  createdAt: '2026-09-20T10:00:00.000Z',
  certificateCode: 'A1B2C3D4E5F6',
};

describe('groupApplicants', () => {
  it('orders groups by urgency, keeps server order inside a group and hides empty groups', () => {
    const list = [
      applicant({ id: 'a', status: 'completed', review }),
      applicant({ id: 'b', status: 'applied' }),
      applicant({ id: 'c', status: 'submitted' }),
      applicant({ id: 'd', status: 'applied' }),
      applicant({ id: 'e', status: 'withdrawn' }),
    ];
    const groups = groupApplicants(list);
    expect(groups.map((group) => group.title)).toEqual(['Needs review', 'New applications', 'Completed']);
    expect(groups[1]?.applicants.map((item) => item.id)).toEqual(['b', 'd']);
  });

  it('puts people who left the work (withdrawn after acceptance) in a last "Left" group', () => {
    const started = '2026-09-01T10:00:00.000Z';
    const groups = groupApplicants([
      applicant({ id: 'a', status: 'withdrawn', acceptedAt: started }),
      applicant({ id: 'b', status: 'declined', acceptedAt: started }),
      applicant({ id: 'c', status: 'withdrawn' }),
    ]);
    expect(groups.map((group) => [group.title, group.applicants.map((item) => item.id)])).toEqual([
      ['Declined', ['b']],
      ['Left', ['a']],
    ]);
  });

  it('counts applicants for the stat cards', () => {
    const counts = countApplicants([
      applicant({ status: 'applied' }),
      applicant({ status: 'in_progress' }),
      applicant({ status: 'submitted' }),
      applicant({ status: 'completed', review }),
      applicant({ status: 'completed', review: { ...review, rating: 5 } }),
      applicant({ status: 'withdrawn' }),
    ]);
    expect(counts).toEqual({ total: 5, pending: 1, working: 2, awaitingReview: 1, completed: 2, averageRating: 4.8 });
    expect(countApplicants([]).averageRating).toBeNull();
  });
});

describe('review form', () => {
  it('pre-selects the project skills and requires a rating and feedback', () => {
    const initial = initialReviewForm(['Figma', 'Mobile UI']);
    expect(initial).toEqual({ rating: 0, feedback: '', verifiedSkills: ['Figma', 'Mobile UI'] });
    expect(validateReview(initial)).toEqual({
      rating: 'Choose a rating from 1 to 5 stars',
      feedback: 'Write a short feedback for the student',
    });
    expect(validateReview({ ...initial, rating: 5, feedback: '   ' }).feedback).toBeDefined();
    expect(validateReview({ ...initial, rating: 6, feedback: 'ok' }).rating).toBeDefined();
    expect(validateReview({ ...initial, rating: 3, feedback: 'x'.repeat(2001) }).feedback).toBe(
      'Feedback can be up to 2,000 characters',
    );
    expect(validateReview({ ...initial, rating: 3, feedback: 'Solid work', verifiedSkills: [] })).toEqual({});
  });

  it('toggles skills in project order and trims the payload', () => {
    const order = ['Figma', 'Mobile UI', 'User Testing'];
    expect(toggleSkill(['Figma', 'User Testing'], 'Figma', order)).toEqual(['User Testing']);
    expect(toggleSkill(['User Testing'], 'Figma', order)).toEqual(['Figma', 'User Testing']);
    expect(toReviewInput({ rating: 4, feedback: ' Nice work ', verifiedSkills: ['Figma'] })).toEqual({
      rating: 4,
      feedback: 'Nice work',
      verifiedSkills: ['Figma'],
    });
  });

  it('unchecks the skills when the rating drops below 3 and restores them when it goes back up', () => {
    const skills = ['Figma', 'Mobile UI'];
    const initial = initialReviewForm(skills);
    const low = rateReview(initial, 2, skills);
    expect(low).toEqual({ ...initial, rating: 2, verifiedSkills: [] });
    expect(isLowRating(low.rating)).toBe(true);

    const manual = { ...low, verifiedSkills: ['Figma'] };
    expect(rateReview(manual, 1, skills).verifiedSkills).toEqual(['Figma']);
    expect(rateReview(low, 4, skills).verifiedSkills).toEqual(skills);
    expect(rateReview(manual, 4, skills).verifiedSkills).toEqual(['Figma']);
    expect(rateReview({ ...initial, rating: 5 }, 3, skills).verifiedSkills).toEqual(skills);
    expect(isLowRating(0)).toBe(false);
    expect(isLowRating(3)).toBe(false);
  });

  it('maps server field errors', () => {
    expect(serverReviewErrors([{ field: 'verifiedSkills.1', message: 'Too long' }, { field: 'x', message: 'y' }])).toEqual({
      verifiedSkills: 'Too long',
    });
  });
});
