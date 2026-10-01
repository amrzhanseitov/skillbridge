import type { SeedWorkFormat } from './seed-data.js';
import { generatedStudentKey } from './seed-people.js';

/**
 * The story behind `npm run demo:showcase -- <student email>`: a fictional e-scooter startup, SteppeRide, that
 * found the student in Talent search, shortlisted and invited them, and now works with them. One student account
 * then shows every v0.0.2 feature from both sides. Times are minutes before "now", so the story always looks live.
 */

export const minutes = (n: number): number => n;
export const hours = (n: number): number => n * 60;
export const days = (n: number): number => n * 24 * 60;

/** Story texts say `{first}` where the student's first name goes. */
export const personalize = (text: string, firstName: string): string => text.replaceAll('{first}', firstName);

export const SHOWCASE_OWNER = {
  key: 'showcase-dana',
  email: 'dana@stepperide.test',
  fullName: 'Dana Serikova',
} as const;

export const SHOWCASE_COMPANY = {
  key: 'showcase-stepperide',
  name: 'SteppeRide',
  industry: 'Urban Mobility',
  tagline: 'Electric scooters for every street in Almaty',
  headquarters: 'Almaty, Kazakhstan',
  teamSize: '51-200',
  website: 'https://stepperide.test',
  logoUrl: '/images/logos/stepperide.png',
  /** "On SkillBridge since …" on the public page. */
  joinedAgo: 70 * 24 * 60,
  description:
    'SteppeRide runs 4,000 shared electric scooters and bikes across Almaty. Riders unlock a scooter with a QR code, ride, and park in any green zone. We are a product-first team of 120 people and we love giving students real problems from our roadmap.',
} as const;

/** Profile fields filled in for the student, but only where they are still empty (their own data stays). */
export const SHOWCASE_PROFILE = {
  headline: 'Product Design Student · UI/UX',
  about:
    'I design mobile products end to end: research, flows, prototypes and the final pixels. I like problems where a small UX change moves a real business number.',
  university: 'Satbayev University',
  degree: 'B.Sc. Information Systems',
  studyStartYear: 2023,
  studyEndYear: 2027,
  skills: ['Figma', 'Mobile UI', 'Prototyping', 'User Research', 'Visual Design', 'UX Writing'],
  weeklyHours: 20,
} as const;

export interface ShowcaseProject {
  readonly key: string;
  readonly title: string;
  readonly category: string;
  readonly description: string;
  readonly skills: readonly string[];
  readonly deliverables: readonly string[];
  readonly durationWeeks: number;
  /** Application deadline, days from today. */
  readonly deadlineInDays: number;
  readonly workFormat: SeedWorkFormat;
  readonly location: string;
  readonly stipendUsd: number | null;
  readonly status: 'open' | 'closed';
  readonly createdAgo: number;
}

/** The project the student works on right now (resubmitted, waiting for the company's review). */
export const UNLOCK_FLOW = 'unlock-flow';
/** Open project the student is invited to; four other students applied (compare, match scores, chat). */
export const REFERRAL_SCREENS = 'referral-screens';
/** Finished earlier: 5-star review, verified skills and a public certificate. */
export const APP_STORE_KIT = 'app-store-kit';
/** Open project with no applicants yet, so the public company page has more than one open role. */
export const NIGHT_RIDES = 'night-rides';

export const SHOWCASE_PROJECTS: readonly ShowcaseProject[] = [
  {
    key: UNLOCK_FLOW,
    title: 'Scooter Unlock Flow Redesign',
    category: 'Design / UX Research',
    description:
      'One in five riders gives up between scanning the QR code and the scooter actually unlocking. Redesign the unlock flow in our rider app: map where people drop off, explore alternatives and deliver a tested high-fidelity prototype, including the unhappy paths.',
    skills: ['Figma', 'Mobile UI', 'Prototyping', 'User Research'],
    deliverables: [
      'Drop-off map of the current unlock flow',
      'Three alternative unlock flows as wireframes',
      'High-fidelity Figma prototype with error and offline states',
      'Usability test notes from at least 5 riders',
    ],
    durationWeeks: 4,
    // Closed early (position filled); the date shown to the student as the work deadline stays ahead.
    deadlineInDays: 14,
    workFormat: 'remote',
    location: '',
    stipendUsd: 400,
    status: 'closed',
    createdAgo: days(20),
  },
  {
    key: REFERRAL_SCREENS,
    title: 'Referral Program Screens',
    category: 'Design / Frontend Prototyping',
    description:
      'We are launching "Invite a friend, ride free". Design the referral screens of the rider app: the invite entry point, sharing, the friend’s first ride and the reward. Short, clear copy matters as much as the visuals.',
    skills: ['Figma', 'Mobile UI', 'UX Writing', 'Prototyping'],
    deliverables: [
      'User flow for inviter and invited friend',
      'High-fidelity screens for iOS and Android',
      'Copy deck for every referral screen and push notification',
    ],
    durationWeeks: 3,
    deadlineInDays: 21,
    workFormat: 'remote',
    location: '',
    stipendUsd: 350,
    status: 'open',
    createdAgo: days(6),
  },
  {
    key: APP_STORE_KIT,
    title: 'App Store Screenshots & Icon Set',
    category: 'Design / UX Research',
    description:
      'Refresh how SteppeRide looks in the App Store and Google Play: a new icon family for ride types and six store screenshots that explain the product in three seconds.',
    skills: ['Figma', 'Visual Design', 'Mobile UI'],
    deliverables: ['Icon set for 4 ride types', '6 App Store and Google Play screenshots', 'Source Figma file'],
    durationWeeks: 2,
    deadlineInDays: -40,
    workFormat: 'remote',
    location: '',
    stipendUsd: 250,
    status: 'closed',
    createdAgo: days(48),
  },
  {
    key: NIGHT_RIDES,
    title: 'Night Ride Safety Research',
    category: 'Design / UX Research',
    description:
      'Most of our incidents happen after 22:00. Interview night riders, ride along with our field team and turn what you learn into three product ideas we can test this winter.',
    skills: ['User Research', 'Usability Testing', 'Interviewing'],
    deliverables: ['Interview guide', 'Research report with 10+ rider interviews', 'Three testable product ideas'],
    durationWeeks: 5,
    deadlineInDays: 30,
    workFormat: 'hybrid',
    location: 'Almaty, Kazakhstan',
    stipendUsd: null,
    status: 'open',
    createdAgo: days(3),
  },
];

export type ShowcaseSender = 'student' | 'company';

export interface ShowcaseMessage {
  readonly from: ShowcaseSender;
  readonly ago: number;
  readonly body: string;
}

/** The student's current project: invited → accepted → submitted → changes requested → resubmitted. */
export const UNLOCK_FLOW_WORK = {
  invitationMessage:
    'Hi {first}! We loved the icon set you did for our App Store page. Want to take on our biggest UX problem next: the scooter unlock flow?',
  invitedAgo: days(14),
  acceptedAgo: days(12),
  motivation: 'I rode SteppeRide every day this summer and lost two rides at the QR step myself, so I would love to fix it.',
  firstSubmittedAgo: days(4),
  changesRequestedAgo: days(3),
  changeRequest:
    'Great start, the new scan screen is much clearer! Before we sign off please add: 1) a low battery state, 2) what happens when the scooter has no internet, 3) manual entry of the scooter code when the QR sticker is scratched.',
  resubmittedAgo: hours(5),
  submission: {
    linkUrl: 'https://www.figma.com/proto/stepperide-unlock-flow-v2',
    notes:
      'v2: low battery warning before unlock, Bluetooth fallback when the scooter is offline, and manual code entry. The changelog is on the first page of the prototype.',
  },
  messages: [
    { from: 'company', ago: days(12), body: 'Welcome on board, {first}! Kickoff notes and screen recordings of the current flow: https://stepperide.test/kickoff-unlock' },
    { from: 'student', ago: days(12) - minutes(25), body: 'Thanks Dana! I watched the recordings: most people get stuck right after the camera opens. I will start there.' },
    { from: 'student', ago: days(9), body: 'Quick question: can riders unlock without sharing their location?' },
    { from: 'company', ago: days(9) - minutes(40), body: 'No, the city permit requires it. But we can explain why before we ask for it.' },
    { from: 'student', ago: days(4), body: 'Submitted v1: three unlock variants plus a clickable prototype of the one I recommend.' },
    { from: 'company', ago: days(3), body: 'Really good progress. I sent a change request with the three unhappy paths our support team sees most.' },
    { from: 'student', ago: days(3) - hours(1), body: 'Got it, adding low battery, offline and manual code entry this week.' },
    { from: 'student', ago: hours(5), body: 'Resubmitted! All three states are in the prototype: https://www.figma.com/proto/stepperide-unlock-flow-v2' },
    { from: 'company', ago: minutes(3), body: 'The offline fallback is exactly what support asked for. I am reviewing everything today, a certificate is on its way!' },
  ] satisfies readonly ShowcaseMessage[],
  studentReadAgo: hours(5),
  companyReadAgo: minutes(2),
} as const;

/** Earlier work with a review, verified skills and a certificate. */
export const APP_STORE_KIT_WORK = {
  appliedAgo: days(46),
  acceptedAgo: days(44),
  submittedAgo: days(32),
  reviewedAgo: days(31),
  motivation: 'I draw icons for fun and would love to see mine on thousands of phones in Almaty.',
  submission: { linkUrl: 'https://www.figma.com/file/stepperide-store-kit', notes: '4 ride-type icons, 6 screenshots in RU/KZ/EN.' },
  review: {
    rating: 5,
    feedback:
      '{first} delivered a crisp icon set and six store screenshots in under two weeks, and our store page conversion went up after the update. Clear communication and fast iterations.',
    verifiedSkills: ['Figma', 'Visual Design', 'Mobile UI'],
  },
} as const;

/** The pending invitation the presenter can accept live. */
export const REFERRAL_INVITATION = {
  ago: days(1),
  message:
    '{first}, after the unlock flow we would love you on the referral launch too. Paid, 3 weeks, fully remote. Accept and we start on Monday!',
} as const;

export interface ShowcaseApplicant {
  /** A generated demo student (seed-people.ts). */
  readonly studentKey: string;
  readonly appliedAgo: number;
  readonly motivation: string;
  readonly messages?: readonly ShowcaseMessage[];
}

/** Other students who applied to the referral project, so Compare applicants and match scores have rows. */
export const REFERRAL_APPLICANTS: readonly ShowcaseApplicant[] = [
  {
    studentKey: generatedStudentKey(5),
    appliedAgo: days(4),
    motivation: 'I write UX copy in three languages and shipped onboarding screens for a delivery app in Almaty.',
    messages: [
      { from: 'student', ago: minutes(25), body: 'Hi Dana! Is the referral reward shown in tenge or in free minutes? I want to tailor my concept to it.' },
    ],
  },
  {
    studentKey: generatedStudentKey(11),
    appliedAgo: days(3),
    motivation: 'Visual design is my strongest side; I can make the reward moment feel like a small celebration.',
  },
  {
    studentKey: generatedStudentKey(13),
    appliedAgo: days(2),
    motivation: 'I prototype in Figma and code, so I can hand over screens that are easy to build.',
  },
  {
    studentKey: generatedStudentKey(6),
    appliedAgo: hours(20),
    motivation: 'I care about accessibility and would make sure the sharing flow works with screen readers.',
  },
];

export interface ShowcaseShortlistEntry {
  /** null = the showcase student. */
  readonly studentKey: string | null;
  readonly note: string;
  readonly tags: readonly string[];
  readonly ago: number;
}

export const SHORTLIST: readonly ShowcaseShortlistEntry[] = [
  { studentKey: null, note: 'Fast, asks the right questions. First choice for rider app work.', tags: ['UI/UX', 'Mobile', 'Top pick'], ago: days(15) },
  { studentKey: generatedStudentKey(5), note: 'Strong UX writing in RU/KZ/EN.', tags: ['UX Writing'], ago: days(4) },
  { studentKey: generatedStudentKey(6), note: 'Accessibility focus; consider for the night ride research.', tags: ['Research'], ago: days(2) },
];
