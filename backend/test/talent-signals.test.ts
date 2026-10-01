import { describe, expect, it } from 'vitest';
import {
  buildSignals,
  EMPTY_AVAILABILITY,
  emptySignals,
  TOP_VERIFIED_SKILLS,
  type TalentProfile,
} from '../src/modules/shared/talent-profiles.js';

const alex: TalentProfile = {
  studentId: 'alex',
  skills: ['React', 'TypeScript', 'D3.js', 'Figma', 'Node.js'],
  location: 'Stanford, CA',
  discoverable: true,
  profileVisibility: 'public',
  availability: { weeklyHours: 10, availableFrom: null },
  completedProjects: 3,
  averageRating: 4.9,
  verified: [
    { name: 'React & TypeScript', projectCount: 3, averageRating: 4.9 },
    { name: 'UI Design & Prototyping', projectCount: 2, averageRating: 5 },
    { name: 'REST API Integration', projectCount: 1, averageRating: 4.8 },
  ],
};

describe('buildSignals', () => {
  it('summarises the evidence and scores it against the target skills', () => {
    const signals = buildSignals(alex, ['React', 'D3.js', 'Data Viz']);
    expect(signals).toEqual({
      stats: { completedProjects: 3, verifiedSkills: 3, averageRating: 4.9 },
      topVerifiedSkills: [
        { name: 'React & TypeScript', projectCount: 3, matchPercent: 90 },
        { name: 'UI Design & Prototyping', projectCount: 2, matchPercent: 75 },
        { name: 'REST API Integration', projectCount: 1, matchPercent: 50 },
      ],
      match: expect.objectContaining({ score: 47, label: 'partial' }),
      location: 'Stanford, CA',
      availability: { weeklyHours: 10, availableFrom: null },
    });
  });

  it('has no match without a target', () => {
    expect(buildSignals(alex, null).match).toBeNull();
    expect(buildSignals(alex, []).match).toBeNull();
  });

  it('masks availability unless the student is discoverable', () => {
    const hidden: TalentProfile = { ...alex, discoverable: false, availability: { weeklyHours: 20, availableFrom: '2026-10-15' } };
    expect(buildSignals(hidden, null).availability).toEqual(EMPTY_AVAILABILITY);
  });

  it('lists verified skills in passport order (projects desc, then name) and caps them', () => {
    const many: TalentProfile = {
      ...alex,
      verified: ['Zeta', 'Alpha', 'Gamma', 'Beta', 'Eta', 'Delta', 'Epsilon'].map((name, index) => ({
        name,
        projectCount: index === 0 ? 2 : 1,
        averageRating: 4.5,
      })),
    };
    const top = buildSignals(many, null).topVerifiedSkills.map((skill) => skill.name);
    expect(TOP_VERIFIED_SKILLS).toBe(6);
    expect(top).toEqual(['Zeta', 'Alpha', 'Beta', 'Delta', 'Epsilon', 'Eta']);
    expect(buildSignals(many, null, 2).topVerifiedSkills).toHaveLength(2);
    expect(buildSignals(many, null).stats.verifiedSkills).toBe(7);
  });

  it('never exposes anything beyond the documented signal fields (no email, GPA or notes)', () => {
    expect(Object.keys(buildSignals(alex, ['React'])).sort()).toEqual([
      'availability',
      'location',
      'match',
      'stats',
      'topVerifiedSkills',
    ]);
  });
});

describe('emptySignals', () => {
  it('is a zero-evidence placeholder with no match and no availability', () => {
    expect(emptySignals()).toEqual({
      stats: { completedProjects: 0, verifiedSkills: 0, averageRating: null },
      topVerifiedSkills: [],
      match: null,
      location: '',
      availability: { weeklyHours: null, availableFrom: null },
    });
  });
});
