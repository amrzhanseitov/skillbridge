/** Test fixtures for the Skill Passport pages (Alex Mercer from Figma). Only imported by *.test.tsx files. */
import type { CompletedProjectEvidence, SkillPassport, StudentProfile } from '../../api/types';
import { EMPTY_AVAILABILITY, TEST_CERTIFICATE_CODE } from '../../test/fixtures';

export const ALEX_ID = '00000000-0000-4000-8000-0000000000a1';

export const alexProfile: StudentProfile = {
  id: ALEX_ID,
  fullName: 'Alex Mercer',
  avatarUrl: null,
  headline: 'Computer Science & Design Student',
  location: 'Palo Alto, CA',
  about:
    'Full-stack designer and engineer with a passion for web developer tools and intuitive user experiences. Hand-on experience completing micro-projects for Brex, Webflow, and Supabase.',
  university: 'Stanford University',
  degree: 'B.S. Computer Science & Design',
  studyStartYear: 2023,
  studyEndYear: 2027,
  gpa: null,
  skills: ['React', 'TypeScript'],
  portfolioUrl: '',
  githubUrl: '',
  discoverable: false,
  availability: EMPTY_AVAILABILITY,
};

function evidence(id: string, title: string, company: string, rating: number, feedback: string, verified = true): CompletedProjectEvidence {
  return {
    applicationId: `app-${id}`,
    project: { id: `project-${id}`, title, skills: ['React'], durationWeeks: 4 },
    company: { id: `company-${id}`, name: company, logoUrl: null, isVerified: verified, industry: 'Finance' },
    submission: null,
    review: {
      rating,
      feedback,
      verifiedSkills: ['React & TypeScript'],
      createdAt: '2026-09-01T12:00:00.000Z',
      certificateCode: TEST_CERTIFICATE_CODE,
    },
    completedAt: '2026-09-01T12:00:00.000Z',
  };
}

export const alexPassport: SkillPassport = {
  profile: alexProfile,
  stats: { completedProjects: 2, verifiedSkills: 4, averageRating: 4.9 },
  verifiedSkills: [
    { name: 'React & TypeScript', projectCount: 3, matchPercent: 90 },
    { name: 'UI Design & Prototyping', projectCount: 2, matchPercent: 75 },
    { name: 'REST API Integration', projectCount: 1, matchPercent: 50 },
    { name: 'D3.js', projectCount: 1, matchPercent: 50 },
  ],
  completedProjects: [
    evidence(
      'brex',
      'Financial Dashboard Data Visualization',
      'Brex',
      5,
      'Alex produced phenomenal charts for our internal financial tool.',
    ),
    evidence('supabase', 'Developer Documentation API Audit', 'Supabase', 4.8, 'Remarkable accuracy and clean documentation.', false),
  ],
};

export const emptyPassport: SkillPassport = {
  profile: { ...alexProfile, about: '', university: '', degree: '' },
  stats: { completedProjects: 0, verifiedSkills: 0, averageRating: null },
  verifiedSkills: [],
  completedProjects: [],
};
