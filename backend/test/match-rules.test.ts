import { describe, expect, it } from 'vitest';
import {
  matchLabel,
  normSkill,
  scoreMatch,
  skillKeys,
  skillsMatch,
  STUDENT_MATCH_MIN,
  type VerifiedEvidence,
} from '../src/modules/shared/match-rules.js';

/** Seed-equivalent evidence (backend/src/db/seed-people.ts and seed-activity.ts). */
const AMIR_SKILLS = ['Python', 'FastAPI', 'PostgreSQL', 'Git', 'Figma', 'Docker', 'REST APIs', 'SQLAlchemy'];
const AMIR_VERIFIED: readonly VerifiedEvidence[] = [
  { name: 'Python', projectCount: 3, averageRating: 4.8 },
  { name: 'FastAPI', projectCount: 2, averageRating: 4.9 },
  { name: 'PostgreSQL', projectCount: 2, averageRating: 4.7 },
  { name: 'REST APIs', projectCount: 1, averageRating: 5 },
  { name: 'Docker', projectCount: 1, averageRating: 4.6 },
];
const ALEX_SKILLS = ['React', 'TypeScript', 'D3.js', 'Figma', 'Node.js'];
const ALEX_VERIFIED: readonly VerifiedEvidence[] = [
  { name: 'React & TypeScript', projectCount: 3, averageRating: 4.9 },
  { name: 'UI Design & Prototyping', projectCount: 2, averageRating: 5 },
  { name: 'REST API Integration', projectCount: 1, averageRating: 4.8 },
];
const PROJECTS = {
  datapulseFastapi: ['FastAPI', 'Python', 'REST APIs'],
  stripeCheckout: ['Figma', 'Mobile UI', 'User Testing', 'Interactive Prototyping'],
  brexDashboard: ['React', 'D3.js', 'Data Viz'],
  linearSentiment: ['Python', 'NLP', 'Machine Learning'],
} as const;

describe('normSkill', () => {
  it('trims, collapses inner whitespace and lowercases', () => {
    expect(normSkill('  React   Native ')).toBe('react native');
    expect(normSkill('\tUI\n Design')).toBe('ui design');
  });
});

describe('skillKeys', () => {
  it.each([
    ['React & TypeScript', ['react & typescript', 'react', 'typescript']],
    ['UI/UX', ['ui/ux', 'ui', 'ux']],
    ['SQL, NoSQL', ['sql, nosql', 'sql', 'nosql']],
    ['Research and Development', ['research and development', 'research', 'development']],
    ['Node.js + Express', ['node.js + express', 'node.js', 'express']],
    ['HTML+CSS', ['html+css', 'html', 'css']],
    ['Python', ['python']],
    ['Android', ['android']],
  ])('splits %j into its parts', (skill, keys) => {
    expect(skillKeys(skill)).toEqual(keys);
  });

  it('keeps a trailing or doubled "+" as part of the name (C++ is not C)', () => {
    expect(skillKeys('C++')).toEqual(['c++']);
    expect(skillKeys('C/C++')).toEqual(['c/c++', 'c', 'c++']);
  });

  it('never returns duplicates or empty keys', () => {
    expect(skillKeys('React & React')).toEqual(['react & react', 'react']);
    expect(skillKeys('React &')).toEqual(['react &', 'react']);
  });
});

describe('skillsMatch', () => {
  it.each([
    ['React', 'React & TypeScript', true],
    ['TypeScript', 'React & TypeScript', true],
    ['react', ' REACT ', true],
    ['UI Design & Prototyping', 'Prototyping', true],
    ['Java', 'JavaScript', false],
    ['C', 'C++', false],
    ['React Native', 'React', false],
    ['Interactive Prototyping', 'UI Design & Prototyping', false],
  ])('%j vs %j → %s', (a, b, expected) => {
    expect(skillsMatch(a, b)).toBe(expected);
    expect(skillsMatch(b, a)).toBe(expected);
  });
});

describe('scoreMatch personas (seed data)', () => {
  it('Amir vs DataPulse FastAPI → 100, strong', () => {
    const match = scoreMatch(PROJECTS.datapulseFastapi, AMIR_SKILLS, AMIR_VERIFIED);
    expect(match).toMatchObject({ score: 100, label: 'strong' });
    expect(match?.skills.map((s) => s.level)).toEqual(['verified', 'verified', 'verified']);
  });

  it('Amir vs Stripe UI Redesign → 10, partial (Figma is self-reported)', () => {
    const match = scoreMatch(PROJECTS.stripeCheckout, AMIR_SKILLS, AMIR_VERIFIED);
    expect(match).toMatchObject({ score: 10, label: 'partial' });
    expect(match?.skills.map((s) => s.level)).toEqual(['self_reported', 'missing', 'missing', 'missing']);
  });

  it('Alex vs Brex dashboard → 47, partial', () => {
    const match = scoreMatch(PROJECTS.brexDashboard, ALEX_SKILLS, ALEX_VERIFIED);
    expect(match).toEqual({
      score: 47,
      label: 'partial',
      skills: [
        { skill: 'React', level: 'verified', projectCount: 3, averageRating: 4.9 },
        { skill: 'D3.js', level: 'self_reported', projectCount: 0, averageRating: null },
        { skill: 'Data Viz', level: 'missing', projectCount: 0, averageRating: null },
      ],
    });
  });

  it('Amir vs Linear Sentiment → 33 (Python verified)', () => {
    const match = scoreMatch(PROJECTS.linearSentiment, AMIR_SKILLS, AMIR_VERIFIED);
    expect(match).toMatchObject({ score: 33, label: 'partial' });
    expect(match?.skills[0]).toEqual({ skill: 'Python', level: 'verified', projectCount: 3, averageRating: 4.8 });
  });
});

describe('scoreMatch rules', () => {
  it('returns null when there is nothing to match against', () => {
    expect(scoreMatch([], AMIR_SKILLS, AMIR_VERIFIED)).toBeNull();
  });

  it('de-duplicates targets case-insensitively and keeps the first spelling and order', () => {
    const match = scoreMatch(['React', ' react', 'Figma'], ['figma'], []);
    expect(match?.skills.map((s) => s.skill)).toEqual(['React', 'Figma']);
    expect(match?.score).toBe(20);
  });

  it('credits verified ≥ 4.0 as 1.0, verified below 4.0 as 0.8, self-reported as 0.4', () => {
    const verified: VerifiedEvidence[] = [
      { name: 'A', projectCount: 1, averageRating: 4 },
      { name: 'B', projectCount: 1, averageRating: 3.9 },
    ];
    expect(scoreMatch(['A'], [], verified)?.score).toBe(100);
    expect(scoreMatch(['B'], [], verified)?.score).toBe(80);
    expect(scoreMatch(['C'], ['C'], verified)?.score).toBe(40);
    expect(scoreMatch(['A', 'B', 'C', 'D'], ['C'], verified)?.score).toBe(55);
  });

  it('picks the verified evidence with the most projects, then the best rating', () => {
    const verified: VerifiedEvidence[] = [
      { name: 'React & TypeScript', projectCount: 1, averageRating: 5 },
      { name: 'React', projectCount: 3, averageRating: 3.5 },
      { name: 'react', projectCount: 3, averageRating: 3.8 },
    ];
    const match = scoreMatch(['React'], [], verified);
    expect(match?.skills[0]).toEqual({ skill: 'React', level: 'verified', projectCount: 3, averageRating: 3.8 });
    expect(match?.score).toBe(80);
  });

  it('prefers verified evidence over a self-reported skill with the same name', () => {
    const match = scoreMatch(['Python'], ['Python'], [{ name: 'Python', projectCount: 1, averageRating: 4.5 }]);
    expect(match?.skills[0]?.level).toBe('verified');
  });

  it('rounds the score to an integer', () => {
    const verified: VerifiedEvidence[] = [{ name: 'A', projectCount: 1, averageRating: 5 }];
    expect(scoreMatch(['A', 'B', 'C'], [], verified)?.score).toBe(33);
    expect(scoreMatch(['A', 'B', 'C'], ['B'], verified)?.score).toBe(47);
    expect(scoreMatch(['A', 'B', 'C'], ['B', 'C'], verified)?.score).toBe(60);
  });
});

describe('matchLabel', () => {
  it.each([
    [100, 'strong'],
    [80, 'strong'],
    [79, 'good'],
    [50, 'good'],
    [49, 'partial'],
    [0, 'partial'],
  ])('%i → %s', (score, label) => {
    expect(matchLabel(score)).toBe(label);
  });

  it('shares one student-facing threshold for match chips and recommendations', () => {
    expect(STUDENT_MATCH_MIN).toBe(40);
  });
});
