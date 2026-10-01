import { PROJECTS } from './seed-data.js';
import { applicationId, projectId, seedId } from './seed-ids.js';
import { generatedStudentKey, USERS } from './seed-people.js';

/**
 * v0.0.2 demo extras (docs/seed-data.md, "v0.0.2 extras"): discoverability, invitations, the Stripe
 * shortlist, message threads and their notifications. Dates are written for SEED_TODAY (2026-09-24) and
 * shifted with seedDate() at seed time; none is later than the base seed's "now" (2026-09-23 evening).
 * Applied by seedV002 (seed-extras.ts).
 */

export interface SeedDiscoverability {
  readonly studentKey: string;
  readonly weeklyHours: number;
  /** YYYY-MM-DD; null = available now. */
  readonly availableFrom: string | null;
}

export type SeedInvitationStatus = 'pending' | 'declined';

export interface SeedInvitation {
  readonly key: string;
  readonly projectKey: string;
  readonly studentKey: string;
  readonly status: SeedInvitationStatus;
  readonly declineReason: 'busy' | null;
  readonly message: string;
  readonly createdAt: string;
  readonly respondedAt: string | null;
}

export interface SeedShortlistEntry {
  readonly companyKey: string;
  readonly studentKey: string;
  readonly tags: readonly string[];
  readonly note: string;
  readonly createdAt: string;
}

export type SeedSenderRole = 'student' | 'company';

export interface SeedMessage {
  readonly from: SeedSenderRole;
  readonly body: string;
  readonly createdAt: string;
}

export interface SeedThread {
  readonly applicationKey: string;
  readonly messages: readonly SeedMessage[];
  readonly studentReadAt: string | null;
  readonly companyReadAt: string | null;
}

/** What a notification points at: it is only seeded when that row was seeded too. */
export type SeedNotificationRef =
  | { readonly kind: 'invitation'; readonly invitationKey: string }
  | { readonly kind: 'message'; readonly applicationKey: string };

export interface SeedV002Notification {
  readonly key: string;
  readonly userKey: string;
  readonly message: string;
  readonly link: string;
  readonly ref: SeedNotificationRef;
  readonly createdAt: string;
  readonly readAt: string | null;
}

export const V002_SEED_RUN = 'v002';

/** First opt-in of every seeded discoverable student. */
export const DISCOVERABLE_SINCE = '2026-09-20T09:00:00.000Z';

const WEEKLY_HOURS_CYCLE = [10, 15, 20] as const;

export const DISCOVERABLE: readonly SeedDiscoverability[] = [
  { studentKey: 'amir', weeklyHours: 15, availableFrom: null },
  { studentKey: 'alex', weeklyHours: 10, availableFrom: null },
  { studentKey: 'johnathan', weeklyHours: 20, availableFrom: null },
  { studentKey: 'emily', weeklyHours: 10, availableFrom: '2026-10-15' },
  ...Array.from({ length: 12 }, (_, index) => ({
    studentKey: generatedStudentKey(index + 1),
    weeklyHours: WEEKLY_HOURS_CYCLE[index % WEEKLY_HOURS_CYCLE.length] ?? 10,
    availableFrom: null,
  })),
];

export const invitationId = (key: string): string => seedId(`invitation:${key}`);
export const messageId = (applicationKey: string, index: number): string => seedId(`message:${applicationKey}:${index}`);
export const notificationId = (key: string): string => seedId(`notification:${key}`);

function titleOf(projectKey: string): string {
  const project = PROJECTS.find((candidate) => candidate.key === projectKey);
  if (!project) throw new Error(`Unknown seed project "${projectKey}"`);
  return project.title;
}

function nameOf(userKey: string): string {
  const user = USERS.find((candidate) => candidate.key === userKey);
  if (!user) throw new Error(`Unknown seed user "${userKey}"`);
  return user.fullName;
}

/** Stripe invitations: 2 pending (quota "2 of 30") and 1 declined. Linear has no owner, so it invites nobody. */
export const INVITATIONS: readonly SeedInvitation[] = [
  {
    key: 'stripe-cs-amir',
    projectKey: 'stripe-cs-automation',
    studentKey: 'amir',
    status: 'pending',
    declineReason: null,
    message:
      'Hi Amir, you ramped up fast on our checkout audit. We also need someone to map and automate our customer-success workflows, and your process-minded backend work fits. Interested?',
    createdAt: '2026-09-23T10:00:00.000Z',
    respondedAt: null,
  },
  {
    key: 'stripe-checkout-alex',
    projectKey: 'stripe-checkout',
    studentKey: 'alex',
    status: 'pending',
    declineReason: null,
    message: "Hi Alex, your prototyping work for Webflow was excellent. We'd love a second designer on the checkout redesign.",
    createdAt: '2026-09-22T11:00:00.000Z',
    respondedAt: null,
  },
  {
    // student18 is not discoverable but is related to Stripe through a completed CS Automation project.
    key: 'stripe-checkout-s18',
    projectKey: 'stripe-checkout',
    studentKey: generatedStudentKey(18),
    status: 'declined',
    declineReason: 'busy',
    message: 'Hi Madina, your workflow map for our CS team was excellent. Would you like to help us test the new checkout flow?',
    createdAt: '2026-09-20T10:00:00.000Z',
    respondedAt: '2026-09-22T09:00:00.000Z',
  },
];

export const SHORTLIST: readonly SeedShortlistEntry[] = [
  {
    companyKey: 'stripe',
    studentKey: 'alex',
    tags: ['frontend', 'dataviz'],
    note: 'Outstanding D3 and prototyping evidence (3 verified projects). Invited to the checkout redesign.',
    createdAt: '2026-09-22T10:40:00.000Z',
  },
  {
    companyKey: 'stripe',
    studentKey: 'emily',
    tags: ['frontend'],
    note: 'Strong React/TypeScript. Applied to CS Automation, decide by Oct 1.',
    createdAt: '2026-09-23T10:30:00.000Z',
  },
  {
    companyKey: 'stripe',
    studentKey: 'johnathan',
    tags: ['design', 'research'],
    note: 'Berkeley design student, wants to run on-campus usability tests.',
    createdAt: '2026-09-23T16:30:00.000Z',
  },
  {
    companyKey: 'stripe',
    studentKey: generatedStudentKey(9),
    tags: ['alumni'],
    note: 'Delivered an excellent checkout audit (5.0). Re-hire for Q4.',
    createdAt: '2026-09-21T09:30:00.000Z',
  },
];

/** Sarah has 2 unread threads (Amir, Johnathan); Amir has read everything; Emily's thread is read on both sides. */
export const THREADS: readonly SeedThread[] = [
  {
    applicationKey: 'amir-stripe-checkout',
    messages: [
      {
        from: 'company',
        body: "Welcome aboard, Amir! I've shared the Figma file. Our biggest drop-off is the card-input step, so start there.",
        createdAt: '2026-09-22T10:05:00.000Z',
      },
      { from: 'student', body: 'Thanks Sarah, I have access. Should the prototype cover Apple Pay, or card input only?', createdAt: '2026-09-22T11:40:00.000Z' },
      { from: 'company', body: 'Card input plus the error states. Apple Pay is a stretch goal.', createdAt: '2026-09-23T09:15:00.000Z' },
      { from: 'student', body: "Perfect, I'll share low-fi wireframes of 3 layouts by Friday.", createdAt: '2026-09-23T18:20:00.000Z' },
    ],
    studentReadAt: '2026-09-23T09:20:00.000Z',
    companyReadAt: '2026-09-23T09:15:00.000Z',
  },
  {
    // Johnathan has only applied and Stripe has not replied: the pre-reply guard stops a second message.
    applicationKey: 'johnathan-stripe-checkout',
    messages: [
      {
        from: 'student',
        body: 'Hi! Is usability testing expected to be remote, or can I recruit participants on campus at Berkeley?',
        createdAt: '2026-09-23T16:10:00.000Z',
      },
    ],
    studentReadAt: '2026-09-23T16:10:00.000Z',
    companyReadAt: null,
  },
  {
    applicationKey: 'emily-stripe-cs-automation',
    messages: [
      { from: 'company', body: "Hi Emily, thanks for applying! Could you share a process map you've built before?", createdAt: '2026-09-23T11:00:00.000Z' },
      { from: 'student', body: "Sure, here's one from my ops internship: https://example.com/emily-process-map", createdAt: '2026-09-23T13:30:00.000Z' },
    ],
    studentReadAt: '2026-09-23T13:30:00.000Z',
    companyReadAt: '2026-09-23T13:45:00.000Z',
  },
];

const STRIPE_CHECKOUT = titleOf('stripe-checkout');
const INVITATIONS_LINK = '/my-projects?tab=invitations';
const messagesLink = (applicationKey: string): string => `/messages?application=${applicationId(applicationKey)}`;

export const V002_NOTIFICATIONS: readonly SeedV002Notification[] = [
  {
    key: 'amir-invited-cs',
    userKey: 'amir',
    message: `Stripe invited you to ${titleOf('stripe-cs-automation')}`,
    link: INVITATIONS_LINK,
    ref: { kind: 'invitation', invitationKey: 'stripe-cs-amir' },
    createdAt: '2026-09-23T10:00:00.000Z',
    readAt: null,
  },
  {
    key: 'alex-invited-checkout',
    userKey: 'alex',
    message: `Stripe invited you to ${STRIPE_CHECKOUT}`,
    link: INVITATIONS_LINK,
    ref: { kind: 'invitation', invitationKey: 'stripe-checkout-alex' },
    createdAt: '2026-09-22T11:00:00.000Z',
    readAt: null,
  },
  {
    key: 'sarah-message-amir',
    userKey: 'sarah',
    message: `New message from ${nameOf('amir')} about ${STRIPE_CHECKOUT}`,
    link: messagesLink('amir-stripe-checkout'),
    ref: { kind: 'message', applicationKey: 'amir-stripe-checkout' },
    createdAt: '2026-09-23T18:20:00.000Z',
    readAt: null,
  },
  {
    key: 'sarah-message-johnathan',
    userKey: 'sarah',
    message: `New message from ${nameOf('johnathan')} about ${STRIPE_CHECKOUT}`,
    link: messagesLink('johnathan-stripe-checkout'),
    ref: { kind: 'message', applicationKey: 'johnathan-stripe-checkout' },
    createdAt: '2026-09-23T16:10:00.000Z',
    readAt: null,
  },
  {
    key: 'sarah-s18-declined',
    userKey: 'sarah',
    message: `${nameOf(generatedStudentKey(18))} declined your invitation to ${STRIPE_CHECKOUT}`,
    link: `/company/projects/${projectId('stripe-checkout')}`,
    ref: { kind: 'invitation', invitationKey: 'stripe-checkout-s18' },
    createdAt: '2026-09-22T09:00:00.000Z',
    readAt: '2026-09-22T12:00:00.000Z',
  },
];
