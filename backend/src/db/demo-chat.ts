import { createNotificationRepository, NOTIFICATION_KIND } from '../modules/notifications/notification-repository.js';
import { assertDemoSeedAllowed } from './admin.js';
import { type Db, type Queryable, withTransaction } from './pool.js';
import { applicationId, seedId } from './seed-ids.js';

/**
 * A ready-to-show chat for local demos (`npm run demo:chat`): continues two seeded threads with messages from the
 * last hour, so both demo accounts see a fresh conversation and an unread dot right after signing in.
 * Re-running replaces the demo messages (deterministic ids) and never touches anything else.
 */

interface DemoLine {
  readonly from: 'student' | 'company';
  readonly minutesAgo: number;
  readonly body: string;
}

interface DemoThread {
  readonly applicationKey: string;
  readonly lines: readonly DemoLine[];
  /** When each side last opened the thread; older than the other side's last message = unread for them. */
  readonly studentReadMinutesAgo: number;
  readonly companyReadMinutesAgo: number;
}

/** Amir ↔ Stripe ends with Stripe (unread for Amir); Emily ↔ Stripe ends with Emily (unread for Sarah). */
const DEMO_THREADS: readonly DemoThread[] = [
  {
    applicationKey: 'amir-stripe-checkout',
    lines: [
      { from: 'student', minutesAgo: 47, body: 'Hi Sarah! The low-fi wireframes for all 3 checkout layouts are ready: https://www.figma.com/proto/skillbridge-demo-checkout' },
      { from: 'company', minutesAgo: 41, body: 'Great work, Amir. Layout B with inline card validation is our favourite.' },
      { from: 'company', minutesAgo: 40, body: 'Could you add the error state for a declined card before Friday?' },
      { from: 'student', minutesAgo: 18, body: 'On it! Should the retry keep the card details the customer already typed?' },
      { from: 'company', minutesAgo: 2, body: "Yes, keep the details and move focus to the CVC field. That's exactly what our support team asked for." },
    ],
    studentReadMinutesAgo: 17,
    companyReadMinutesAgo: 1,
  },
  {
    applicationKey: 'emily-stripe-cs-automation',
    lines: [
      { from: 'student', minutesAgo: 4, body: "Hi Sarah, I've mapped the onboarding hand-offs as a swimlane diagram: https://example.com/emily-cs-swimlane Happy to walk you through it." },
    ],
    studentReadMinutesAgo: 4,
    companyReadMinutesAgo: 30,
  },
];

/** Ids of every demo message slot, so a refresh can delete the previous run's messages. */
const MAX_LINES = 20;
const demoMessageId = (applicationKey: string, index: number): string => seedId(`demo-chat:${applicationKey}:${index}`);

interface ThreadParties {
  readonly studentId: string;
  readonly studentName: string;
  readonly ownerId: string;
  readonly companyName: string;
  readonly projectTitle: string;
}

/** The demo thread's people, or null when the demo application is gone or no longer chat-able. */
async function partiesOf(q: Queryable, appId: string): Promise<ThreadParties | null> {
  const { rows } = await q.query<ThreadParties>(
    `SELECT a.student_id AS "studentId", u.full_name AS "studentName", c.owner_id AS "ownerId",
            c.name AS "companyName", p.title AS "projectTitle"
     FROM applications a
     JOIN users u ON u.id = a.student_id
     JOIN projects p ON p.id = a.project_id
     JOIN companies c ON c.id = p.company_id
     WHERE a.id = $1 AND a.status IN ('applied', 'in_progress', 'submitted') AND c.owner_id IS NOT NULL`,
    [appId],
  );
  return rows[0] ?? null;
}

const minutesBefore = (now: Date, minutes: number): Date => new Date(now.getTime() - minutes * 60_000);

async function writeMessages(q: Queryable, thread: DemoThread, appId: string, parties: ThreadParties, now: Date): Promise<void> {
  const slots = Array.from({ length: MAX_LINES }, (_, index) => demoMessageId(thread.applicationKey, index));
  await q.query('DELETE FROM application_messages WHERE id = ANY($1::uuid[])', [slots]);
  for (const [index, line] of thread.lines.entries()) {
    await q.query(
      `INSERT INTO application_messages (id, application_id, sender_id, sender_role, body, created_at)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [
        demoMessageId(thread.applicationKey, index),
        appId,
        line.from === 'student' ? parties.studentId : parties.ownerId,
        line.from,
        line.body,
        minutesBefore(now, line.minutesAgo),
      ],
    );
  }
}

async function writeReads(q: Queryable, thread: DemoThread, appId: string, now: Date): Promise<void> {
  const reads = [
    ['student', thread.studentReadMinutesAgo],
    ['company', thread.companyReadMinutesAgo],
  ] as const;
  for (const [role, minutesAgo] of reads) {
    await q.query(
      `INSERT INTO application_thread_reads (application_id, reader_role, last_read_at) VALUES ($1, $2, $3)
       ON CONFLICT (application_id, reader_role) DO UPDATE SET last_read_at = EXCLUDED.last_read_at`,
      [appId, role, minutesBefore(now, minutesAgo)],
    );
  }
}

/** One unread "New message" notification for every side that has unread demo messages. */
async function notifyUnread(q: Queryable, thread: DemoThread, appId: string, parties: ThreadParties): Promise<void> {
  const notifications = createNotificationRepository(q);
  const latest = (from: DemoLine['from']) =>
    Math.min(...thread.lines.filter((line) => line.from === from).map((line) => line.minutesAgo), Infinity);
  const link = `/messages?application=${appId}`;
  const about = `about ${parties.projectTitle}`;
  if (latest('company') < thread.studentReadMinutesAgo) {
    await notifications.createOrBump({
      userId: parties.studentId,
      message: `New message from ${parties.companyName} ${about}`,
      link,
      kind: NOTIFICATION_KIND.message,
      refId: appId,
    });
  }
  if (latest('student') < thread.companyReadMinutesAgo) {
    await notifications.createOrBump({
      userId: parties.ownerId,
      message: `New message from ${parties.studentName} ${about}`,
      link,
      kind: NOTIFICATION_KIND.message,
      refId: appId,
    });
  }
}

export interface DemoChatOptions {
  readonly now?: Date;
  readonly env?: string;
}

export interface DemoChatResult {
  /** Application keys whose demo thread was refreshed. */
  readonly threads: readonly string[];
  readonly messages: number;
}

/** (Re)writes the demo conversation. Refuses production; fails when none of the demo threads exist. */
export async function refreshDemoChat(db: Db, options: DemoChatOptions = {}): Promise<DemoChatResult> {
  assertDemoSeedAllowed(options.env ?? process.env.NODE_ENV ?? 'development');
  const now = options.now ?? new Date();
  const result = await withTransaction(db, async (client) => {
    const refreshed: string[] = [];
    let messages = 0;
    for (const thread of DEMO_THREADS) {
      const appId = applicationId(thread.applicationKey);
      const parties = await partiesOf(client, appId);
      if (!parties) continue;
      await writeMessages(client, thread, appId, parties, now);
      await writeReads(client, thread, appId, now);
      await notifyUnread(client, thread, appId, parties);
      refreshed.push(thread.applicationKey);
      messages += thread.lines.length;
    }
    return { threads: refreshed, messages };
  });
  if (result.threads.length === 0) {
    throw new Error('No demo threads found. Seed the demo data first with: npm run db:setup');
  }
  return result;
}
