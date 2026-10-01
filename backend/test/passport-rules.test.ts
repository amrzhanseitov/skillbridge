import { describe, expect, it } from 'vitest';
import {
  aggregateVerifiedSkills,
  matchPercent,
  profileCompletion,
  profileStats,
} from '../src/modules/students/passport-rules.js';
import type { CompletedProjectEvidence, StudentProfile } from '../src/types/api.js';

const emptyProfile: StudentProfile = {
  id: 'student-1',
  fullName: 'Jamie Doe',
  avatarUrl: null,
  headline: '',
  location: '',
  about: '',
  university: '',
  degree: '',
  studyStartYear: null,
  studyEndYear: null,
  gpa: null,
  skills: [],
  portfolioUrl: '',
  githubUrl: '',
  discoverable: false,
  availability: { weeklyHours: null, availableFrom: null },
};

const fullProfile: StudentProfile = {
  ...emptyProfile,
  avatarUrl: '/images/avatars/amir.png',
  headline: 'Information Systems Student',
  location: 'Almaty, Kazakhstan',
  about: 'Backend enthusiast.',
  university: 'KBTU',
  degree: 'Bachelor of Information Systems',
  skills: ['Python', 'FastAPI', 'PostgreSQL'],
  portfolioUrl: 'https://amir.example.com',
  githubUrl: 'https://github.com/amir',
};

function evidence(rating: number, verifiedSkills: string[], id = 'app'): CompletedProjectEvidence {
  const createdAt = '2026-09-01T10:00:00.000Z';
  return {
    applicationId: id,
    project: { id: `project-${id}`, title: 'Project', skills: [], durationWeeks: 3 },
    company: { id: 'c1', name: 'Supabase', logoUrl: null, isVerified: true, industry: 'Developer Tools' },
    submission: null,
    review: { rating, feedback: 'Nice', verifiedSkills, createdAt, certificateCode: 'A1B2C3D4E5F6' },
    completedAt: createdAt,
  };
}

describe('matchPercent', () => {
  it.each([
    [0, 0],
    [1, 50],
    [2, 75],
    [3, 90],
    [4, 92],
    [6, 96],
    [7, 98],
    [8, 98],
    [40, 98],
  ])('%i project(s) -> %i%%', (count, expected) => {
    expect(matchPercent(count)).toBe(expected);
  });
});

describe('profileCompletion', () => {
  it('is 0% with every tip, in order, for an empty profile', () => {
    expect(profileCompletion(emptyProfile)).toEqual({
      percent: 0,
      missing: [
        'Add a profile photo',
        'Add your headline',
        'Add your location',
        'Write a short bio',
        'Add your education',
        'Add at least 3 skills',
        'Add custom portfolio project link',
        'Link verified GitHub repository',
      ],
    });
  });

  it('is 100% with no tips for a complete profile', () => {
    expect(profileCompletion(fullProfile)).toEqual({ percent: 100, missing: [] });
  });

  it('is 85% without portfolio and GitHub links (the Figma state)', () => {
    expect(profileCompletion({ ...fullProfile, portfolioUrl: '', githubUrl: '' })).toEqual({
      percent: 85,
      missing: ['Add custom portfolio project link', 'Link verified GitHub repository'],
    });
  });

  it('needs both university and degree, at least 3 skills, and ignores whitespace-only text', () => {
    const result = profileCompletion({ ...fullProfile, degree: '', skills: ['Python', 'SQL'], headline: '   ' });
    expect(result.missing).toEqual(['Add your headline', 'Add your education', 'Add at least 3 skills']);
    expect(result.percent).toBe(50);
  });

  it('rounds half weights', () => {
    expect(profileCompletion({ ...emptyProfile, githubUrl: 'https://github.com/x' }).percent).toBe(8);
  });
});

describe('aggregateVerifiedSkills', () => {
  it('counts each skill once per project, merges letter case and sorts by count then name', () => {
    const skills = aggregateVerifiedSkills([
      evidence(5, ['Python', 'Docker', 'python'], 'a'),
      evidence(4, ['PYTHON', 'FastAPI'], 'b'),
      evidence(4, ['Docker', 'Airflow'], 'c'),
    ]);
    expect(skills).toEqual([
      { name: 'Docker', projectCount: 2, matchPercent: 75 },
      { name: 'Python', projectCount: 2, matchPercent: 75 },
      { name: 'Airflow', projectCount: 1, matchPercent: 50 },
      { name: 'FastAPI', projectCount: 1, matchPercent: 50 },
    ]);
  });

  it('does not mutate its input', () => {
    const input = [evidence(5, ['Python'], 'a')];
    const snapshot = JSON.stringify(input);
    aggregateVerifiedSkills(input);
    expect(JSON.stringify(input)).toBe(snapshot);
  });
});

describe('profileStats', () => {
  it('averages ratings to one decimal and is null without reviews', () => {
    const items = [evidence(4.8, ['Python']), evidence(5, ['FastAPI']), evidence(4.6, ['Docker'])];
    expect(profileStats(items, aggregateVerifiedSkills(items))).toEqual({
      completedProjects: 3,
      verifiedSkills: 3,
      averageRating: 4.8,
    });
    expect(profileStats([], [])).toEqual({ completedProjects: 0, verifiedSkills: 0, averageRating: null });
  });

  it('rounds the average rating', () => {
    const items = [evidence(4.5, []), evidence(4.6, []), evidence(4.6, [])];
    expect(profileStats(items, []).averageRating).toBe(4.6);
  });
});
