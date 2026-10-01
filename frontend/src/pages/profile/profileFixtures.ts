/** Test fixtures shaped like the demo seed (docs/seed-data.md). Imported by tests only. */
import type { CompletedProjectEvidence, StudentProfile, StudentProfilePayload } from '../../api/types';
import { EMPTY_AVAILABILITY, makeVisibility } from '../../test/fixtures';

export const AMIR_ID = '00000000-0000-4000-8000-000000000001';

export const amirProfile: StudentProfile = {
  id: AMIR_ID,
  fullName: 'Amir Zhanseitov',
  avatarUrl: '/images/avatars/amir.png',
  headline: 'Information Systems Student',
  location: 'Almaty, Kazakhstan',
  about:
    'I am a 3rd-year Information Systems student passionate about backend development, API design, and data-driven solutions.',
  university: 'Kazakh-British Technical University',
  degree: 'Bachelor of Information Systems',
  studyStartYear: 2023,
  studyEndYear: 2027,
  gpa: 3.7,
  skills: ['Python', 'FastAPI', 'PostgreSQL', 'Git', 'Figma', 'Docker', 'REST APIs', 'SQLAlchemy'],
  portfolioUrl: '',
  githubUrl: '',
  discoverable: false,
  availability: EMPTY_AVAILABILITY,
};

export const techflowEvidence: CompletedProjectEvidence = {
  applicationId: 'app-techflow',
  project: {
    id: 'project-techflow',
    title: 'Migrate Legacy SQLite DB to PostgreSQL for Performance Scale',
    skills: ['PostgreSQL', 'Python', 'Docker'],
    durationWeeks: 3,
  },
  company: {
    id: 'company-techflow',
    name: 'TechFlow Solutions',
    logoUrl: '/images/logos/techflow.png',
    isVerified: true,
    industry: 'Software Consulting',
  },
  submission: {
    linkUrl: 'https://github.com/amir-zh/techflow-migration',
    notes: 'Zero-downtime migration scripts with rollback plan.',
    submittedAt: '2026-07-25T10:00:00.000Z',
  },
  review: {
    rating: 4.6,
    feedback: 'Amir planned and executed a zero-downtime migration.',
    verifiedSkills: ['PostgreSQL', 'Python', 'Docker'],
    createdAt: '2026-07-30T10:00:00.000Z',
    certificateCode: '0A1B2C3D4E5F',
  },
  completedAt: '2026-07-30T10:00:00.000Z',
};

export const datapulseEvidence: CompletedProjectEvidence = {
  applicationId: 'app-datapulse',
  project: {
    id: 'project-datapulse',
    title: 'Design and Implement REST API Endpoints with FastAPI',
    skills: ['FastAPI', 'Python', 'REST APIs'],
    durationWeeks: 4,
  },
  company: {
    id: 'company-datapulse',
    name: 'DataPulse Analytics',
    logoUrl: null,
    isVerified: true,
    industry: 'Data Analytics',
  },
  submission: null,
  review: {
    rating: 5,
    feedback: 'Clean FastAPI endpoints with great test coverage.',
    verifiedSkills: ['FastAPI', 'Python', 'REST APIs'],
    createdAt: '2026-08-20T10:00:00.000Z',
    certificateCode: 'F0E1D2C3B4A5',
  },
  completedAt: '2026-08-20T10:00:00.000Z',
};

export const amirPayload: StudentProfilePayload = {
  profile: amirProfile,
  stats: { completedProjects: 3, verifiedSkills: 5, averageRating: 4.8 },
  completion: { percent: 85, missing: ['Add custom portfolio project link', 'Link verified GitHub repository'] },
  visibility: makeVisibility(),
  verifiedSkills: [
    { name: 'Python', projectCount: 3, matchPercent: 90 },
    { name: 'FastAPI', projectCount: 2, matchPercent: 75 },
    { name: 'PostgreSQL', projectCount: 2, matchPercent: 75 },
    { name: 'Docker', projectCount: 1, matchPercent: 50 },
    { name: 'REST APIs', projectCount: 1, matchPercent: 50 },
  ],
  completedProjects: [techflowEvidence, datapulseEvidence],
};

export const blankProfile: StudentProfile = {
  ...amirProfile,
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
};

export const blankPayload: StudentProfilePayload = {
  profile: blankProfile,
  stats: { completedProjects: 0, verifiedSkills: 0, averageRating: null },
  completion: {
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
  },
  visibility: makeVisibility(),
  verifiedSkills: [],
  completedProjects: [],
};
