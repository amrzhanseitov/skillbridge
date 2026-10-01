import { addDays } from '../lib/dates.js';
import { projectId } from './seed-ids.js';
import { generatedStudentKey } from './seed-people.js';

/** Applications, submissions, reviews and notifications of the demo (docs/seed-data.md). */

export type SeedStatus = 'applied' | 'in_progress' | 'submitted' | 'completed' | 'declined' | 'withdrawn';

export interface SeedSubmission {
  readonly linkUrl: string;
  readonly notes: string;
  readonly submittedAt: string;
}

export interface SeedReview {
  readonly rating: number;
  readonly feedback: string;
  readonly verifiedSkills: readonly string[];
  readonly createdAt: string;
}

export interface SeedApplication {
  readonly key: string;
  readonly projectKey: string;
  readonly studentKey: string;
  readonly status: SeedStatus;
  readonly motivation: string;
  readonly createdAt: string;
  readonly updatedAt: string;
  readonly submission: SeedSubmission | null;
  readonly review: SeedReview | null;
}

export interface SeedNotification {
  readonly key: string;
  readonly userKey: string;
  readonly message: string;
  readonly link: string;
  readonly createdAt: string;
  readonly readAt: string | null;
}

const at = (date: string, time = '12:00'): string => `${date}T${time}:00.000Z`;

interface Completion {
  readonly rating: number;
  readonly feedback: string;
  readonly verifiedSkills: readonly string[];
  readonly linkUrl: string;
  readonly notes: string;
  readonly submittedOn: string;
  readonly completedOn: string;
}

function completed(key: string, projectKey: string, studentKey: string, appliedOn: string, motivation: string, work: Completion): SeedApplication {
  return {
    key,
    projectKey,
    studentKey,
    status: 'completed',
    motivation,
    createdAt: at(appliedOn, '09:00'),
    updatedAt: at(work.completedOn, '15:00'),
    submission: { linkUrl: work.linkUrl, notes: work.notes, submittedAt: at(work.submittedOn, '11:00') },
    review: { rating: work.rating, feedback: work.feedback, verifiedSkills: work.verifiedSkills, createdAt: at(work.completedOn, '15:00') },
  };
}

/** Amir's history, newest update first (matches the "My projects" order in Figma). */
const AMIR_APPLICATIONS: readonly SeedApplication[] = [
  {
    key: 'amir-stripe-checkout',
    projectKey: 'stripe-checkout',
    studentKey: 'amir',
    status: 'in_progress',
    motivation: 'I have redesigned mobile flows in Figma for two university projects and tested them with real users. I would love to help reduce checkout drop-off for Stripe.',
    createdAt: at('2026-09-15', '08:30'),
    updatedAt: at('2026-09-22', '10:00'),
    submission: null,
    review: null,
  },
  {
    key: 'amir-vercel-regression',
    projectKey: 'vercel-regression',
    studentKey: 'amir',
    status: 'applied',
    motivation: 'I write integration tests for my FastAPI services every day and want hands-on experience with Playwright and CI pipelines at scale.',
    createdAt: at('2026-09-21', '16:20'),
    updatedAt: at('2026-09-21', '16:20'),
    submission: null,
    review: null,
  },
  {
    key: 'amir-brex-dashboard',
    projectKey: 'brex-dashboard',
    studentKey: 'amir',
    status: 'submitted',
    motivation: 'Data-heavy dashboards are my favourite kind of problem: clean data models first, then charts that answer real questions.',
    createdAt: at('2026-08-14', '11:00'),
    updatedAt: at('2026-09-20', '18:45'),
    submission: {
      linkUrl: 'https://github.com/amir-zh/brex-dashboard-viz',
      notes: 'Interactive D3 dashboard with drill-down charts, deployed preview and README with setup steps.',
      submittedAt: at('2026-09-20', '18:45'),
    },
    review: null,
  },
  completed('amir-supabase-docs', 'supabase-docs', 'amir', '2026-07-29', 'I rely on the Supabase docs daily and would love to make the REST reference even more accurate.', {
    rating: 4.8,
    feedback: 'Remarkable accuracy and clean documentation formatting. Amir systematically audited our REST API and corrected all endpoint descriptions in Markdown.',
    verifiedSkills: ['Python', 'FastAPI', 'PostgreSQL'],
    linkUrl: 'https://github.com/amir-zh/supabase-docs-audit',
    notes: 'Audit sheet, corrected Markdown reference pages and three new guides with runnable SQL.',
    submittedOn: '2026-08-28',
    completedOn: '2026-09-01',
  }),
  completed('amir-datapulse-fastapi', 'datapulse-fastapi', 'amir', '2026-07-10', 'FastAPI is my main framework and I enjoy designing clean, well-documented REST APIs.', {
    rating: 5.0,
    feedback: 'Amir delivered clean, well-structured FastAPI endpoints with thorough request validation and a pytest suite that covered every edge case. The API was production-ready at the first review.',
    verifiedSkills: ['FastAPI', 'Python', 'REST APIs'],
    linkUrl: 'https://github.com/amir-zh/datapulse-metrics-api',
    notes: 'FastAPI service with 8 documented endpoints, pytest suite and OpenAPI docs.',
    submittedOn: '2026-08-17',
    completedOn: '2026-08-20',
  }),
  completed('amir-techflow-migration', 'techflow-migration', 'amir', '2026-06-25', 'I have migrated coursework databases to PostgreSQL before and would love to do it for a real production system.', {
    rating: 4.6,
    feedback: 'Amir planned and executed a zero-downtime migration from SQLite to PostgreSQL. His Python scripts validated every row and the Docker setup made rollback trivial.',
    verifiedSkills: ['PostgreSQL', 'Python', 'Docker'],
    linkUrl: 'https://github.com/amir-zh/techflow-pg-migration',
    notes: 'Migration scripts, Docker Compose setup and a before/after performance report.',
    submittedOn: '2026-07-27',
    completedOn: '2026-07-30',
  }),
];

const ALEX_APPLICATIONS: readonly SeedApplication[] = [
  completed('alex-brex-dashboard', 'brex-dashboard', 'alex', '2026-08-11', 'I love building data visualizations that stay fast and readable, and finance dashboards are a great challenge.', {
    rating: 5.0,
    feedback: 'Alex produced phenomenal charts for our internal financial tool. His attention to design details while writing highly robust, performant D3 graphs was exceptional. Highly recommended student.',
    verifiedSkills: ['React & TypeScript', 'UI Design & Prototyping'],
    linkUrl: 'https://github.com/alexmercer-demo/brex-spend-dashboard',
    notes: 'React dashboard with seven D3 charts, drill-downs and a performance write-up.',
    submittedOn: '2026-09-15',
    completedOn: '2026-09-18',
  }),
  completed('alex-supabase-docs', 'supabase-docs', 'alex', '2026-07-28', 'Developer experience is my passion; clear documentation is where it starts.', {
    rating: 4.8,
    feedback: 'Remarkable accuracy and clean documentation formatting. Alex systematically audited our REST API and corrected all endpoint descriptions correctly in Markdown.',
    verifiedSkills: ['React & TypeScript', 'REST API Integration'],
    linkUrl: 'https://github.com/alexmercer-demo/supabase-docs-audit',
    notes: 'Endpoint audit, corrected reference pages and a React client example for every guide.',
    submittedOn: '2026-08-25',
    completedOn: '2026-08-28',
  }),
  completed('alex-webflow-pricing', 'webflow-pricing', 'alex', '2026-07-02', 'Pricing pages are where design and engineering meet; I would love to prototype one with real motion design.', {
    rating: 4.9,
    feedback: 'Alex delivered a polished, responsive pricing prototype with delightful Framer Motion transitions. The component structure was clean and easy for our design system team to adopt.',
    verifiedSkills: ['React & TypeScript', 'UI Design & Prototyping'],
    linkUrl: 'https://github.com/alexmercer-demo/webflow-pricing-prototype',
    notes: 'React + TypeScript prototype with monthly/yearly toggles and animated plan comparison.',
    submittedOn: '2026-07-21',
    completedOn: '2026-07-24',
  }),
];

function pending(key: string, projectKey: string, studentKey: string, appliedAt: string, motivation: string): SeedApplication {
  return { key, projectKey, studentKey, status: 'applied', motivation, createdAt: appliedAt, updatedAt: appliedAt, submission: null, review: null };
}

/** The only two `applied` Stripe applications, so "Recent Applicants" shows exactly these (newest first). */
const RECENT_APPLICANTS: readonly SeedApplication[] = [
  pending('johnathan-stripe-checkout', 'stripe-checkout', 'johnathan', at('2026-09-23', '14:30'), 'I led the redesign of our campus food-ordering checkout and cut drop-off by 18% in user tests. I would love to bring that research-driven approach to Stripe.'),
  pending('emily-stripe-cs-automation', 'stripe-cs-automation', 'emily', at('2026-09-23', '09:15'), 'I automated our student club onboarding with Zapier and Notion and would love to streamline real customer success workflows.'),
];

const MOTIVATIONS: readonly string[] = [
  'I am excited to apply my design research skills to a product used by millions.',
  'This project matches my coursework and I would love real feedback from an industry team.',
  'I enjoy turning messy flows into simple, testable experiences.',
  'I have prototyped similar flows before and want to learn from experienced reviewers.',
  'I want to build verified experience on a real project with measurable impact.',
];

const CHECKOUT_FEEDBACK: readonly string[] = [
  'Clear research, thoughtful wireframes and a prototype our team could test right away. Great communication throughout.',
  'Strong usability testing and well-argued design decisions. The final prototype handled edge cases nicely.',
  'A polished, accessible checkout concept with a concise report full of actionable recommendations.',
  'Great eye for mobile interaction details; the error states in the prototype were especially well thought out.',
];

const CHECKOUT_SKILL_SETS: readonly (readonly string[])[] = [
  ['Figma', 'Mobile UI', 'User Testing'],
  ['Figma', 'Interactive Prototyping'],
  ['Mobile UI', 'User Testing', 'Interactive Prototyping'],
  ['Figma', 'Mobile UI', 'User Testing', 'Interactive Prototyping'],
];

const AUTOMATION_FEEDBACK: readonly string[] = [
  'The workflow map finally gave our team a shared picture of onboarding. The Zapier prototypes already save us hours every week.',
  'Excellent process discovery and very practical automations. Documentation was clear enough for the whole team to adopt.',
  'Structured, proactive and great with stakeholders; the renewal automation was exactly what we needed.',
];

/** [student number, rating, completion date] — Stripe reviews range from 4.2 to 5.0. */
type PoolCompletion = readonly [student: number, rating: number, completedOn: string];

const CHECKOUT_COMPLETIONS: readonly PoolCompletion[] = [
  [3, 5.0, '2026-09-05'], [4, 4.8, '2026-09-06'], [5, 4.6, '2026-09-08'], [6, 4.9, '2026-09-09'],
  [7, 4.2, '2026-09-10'], [8, 4.7, '2026-09-11'], [9, 5.0, '2026-09-12'], [10, 4.4, '2026-09-14'],
  [11, 4.5, '2026-09-15'], [12, 4.8, '2026-09-16'], [13, 4.3, '2026-09-17'],
];

const AUTOMATION_COMPLETIONS: readonly PoolCompletion[] = [
  [17, 4.7, '2026-08-18'],
  [18, 4.9, '2026-08-27'],
  [19, 4.5, '2026-09-04'],
];

function pick<T>(list: readonly T[], index: number): T {
  const value = list[index % list.length];
  if (value === undefined) throw new Error('Seed list must not be empty');
  return value;
}

function poolCompletions(projectKey: string, firstAppliedOn: string, entries: readonly PoolCompletion[], feedback: readonly string[], skills: readonly (readonly string[])[]): SeedApplication[] {
  return entries.map(([student, rating, completedOn], index) => {
    const studentKey = generatedStudentKey(student);
    return completed(`${studentKey}-${projectKey}`, projectKey, studentKey, addDays(firstAppliedOn, index % 7), pick(MOTIVATIONS, index), {
      rating,
      feedback: pick(feedback, index),
      verifiedSkills: pick(skills, index),
      linkUrl: `https://www.figma.com/proto/skillbridge-demo/${projectKey}-${studentKey}`,
      notes: 'Final deliverables with a short summary of decisions and test results.',
      submittedOn: addDays(completedOn, -2),
      completedOn,
    });
  });
}

function poolEntry(student: number, projectKey: string, status: SeedStatus, appliedOn: string, updatedOn: string): SeedApplication {
  const studentKey = generatedStudentKey(student);
  const submission =
    status === 'submitted'
      ? { linkUrl: `https://www.figma.com/proto/skillbridge-demo/${projectKey}-${studentKey}`, notes: 'High-fidelity prototype and usability test summary.', submittedAt: at(updatedOn, '17:00') }
      : null;
  return { key: `${studentKey}-${projectKey}`, projectKey, studentKey, status, motivation: pick(MOTIVATIONS, student), createdAt: at(appliedOn, '10:00'), updatedAt: at(updatedOn, '17:00'), submission, review: null };
}

/** Stripe applicant pools: checkout 18 live (+1 withdrawn), automation 4; 14 reviews in total. */
const STRIPE_POOL: readonly SeedApplication[] = [
  poolEntry(1, 'stripe-checkout', 'submitted', '2026-08-14', '2026-09-19'),
  poolEntry(2, 'stripe-checkout', 'submitted', '2026-08-15', '2026-09-21'),
  ...poolCompletions('stripe-checkout', '2026-08-13', CHECKOUT_COMPLETIONS, CHECKOUT_FEEDBACK, CHECKOUT_SKILL_SETS),
  poolEntry(14, 'stripe-checkout', 'declined', '2026-08-16', '2026-08-22'),
  poolEntry(15, 'stripe-checkout', 'declined', '2026-08-17', '2026-08-22'),
  poolEntry(16, 'stripe-checkout', 'declined', '2026-08-18', '2026-08-22'),
  poolEntry(20, 'stripe-checkout', 'withdrawn', '2026-08-17', '2026-08-19'),
  ...poolCompletions('stripe-cs-automation', '2026-07-22', AUTOMATION_COMPLETIONS, AUTOMATION_FEEDBACK, [
    ['Zapier', 'Process Mapping', 'Customer Success'],
    ['Zapier', 'Process Mapping'],
    ['Process Mapping', 'Customer Success'],
  ]),
];

export const APPLICATIONS: readonly SeedApplication[] = [
  ...AMIR_APPLICATIONS,
  ...ALEX_APPLICATIONS,
  ...RECENT_APPLICANTS,
  ...STRIPE_POOL,
];

export const NOTIFICATIONS: readonly SeedNotification[] = [
  {
    key: 'amir-accepted',
    userKey: 'amir',
    message: 'Stripe accepted your application for UI Redesign for Mobile E-Commerce checkout flow',
    link: '/my-projects?tab=active',
    createdAt: at('2026-09-22', '10:00'),
    readAt: null,
  },
  {
    key: 'amir-verified',
    userKey: 'amir',
    message: 'Supabase verified your skills: Python, FastAPI, PostgreSQL',
    link: '/passport',
    createdAt: at('2026-09-01', '15:00'),
    readAt: at('2026-09-01', '18:30'),
  },
  {
    key: 'sarah-johnathan',
    userKey: 'sarah',
    message: 'Johnathan Higgins applied to UI Redesign for Mobile E-Commerce checkout flow',
    link: `/company/projects/${projectId('stripe-checkout')}`,
    createdAt: at('2026-09-23', '14:30'),
    readAt: null,
  },
  {
    key: 'sarah-emily',
    userKey: 'sarah',
    message: 'Emily Zhao applied to Customer Success Automation Workflow Map',
    link: `/company/projects/${projectId('stripe-cs-automation')}`,
    createdAt: at('2026-09-23', '09:15'),
    readAt: null,
  },
];
