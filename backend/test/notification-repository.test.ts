import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { createNotificationRepository } from '../src/modules/notifications/notification-repository.js';
import {
  applyTo,
  createWorld,
  insertMessage,
  markThreadRead,
  postProject,
  signUpCompany,
  signUpStudent,
  UNKNOWN_ID,
  type World,
} from './fixtures.js';
import { createTestContext, resetDb } from './helpers.js';

const ctx = createTestContext();
const notifications = createNotificationRepository(ctx.db);

beforeEach(async () => {
  await resetDb(ctx.db);
});

afterAll(async () => {
  await ctx.db.end();
});

interface StoredRow {
  readonly id: string;
  readonly message: string;
  readonly kind: string;
  readonly ref_id: string | null;
  readonly read_at: Date | null;
}

async function rowsOf(userId: string): Promise<StoredRow[]> {
  const { rows } = await ctx.db.query<StoredRow>(
    'SELECT id, message, kind, ref_id, read_at FROM notifications WHERE user_id = $1 ORDER BY created_at DESC, id DESC',
    [userId],
  );
  return rows;
}

const REF = '11111111-1111-4111-8111-111111111111';
const OTHER_REF = '22222222-2222-4222-8222-222222222222';

describe('create', () => {
  it('inserts plain notifications as separate rows, with an empty kind', async () => {
    const { user } = await signUpStudent(ctx.app);
    await notifications.create({ userId: user.id, message: 'One', link: '/a' });
    await notifications.create({ userId: user.id, message: 'Two', link: '/b' });
    const rows = await rowsOf(user.id);
    expect(rows.map((row) => row.message)).toEqual(['Two', 'One']);
    expect(rows.every((row) => row.kind === '' && row.ref_id === null)).toBe(true);
  });

  it('bumps instead of duplicating when a kind and ref are given', async () => {
    const { user } = await signUpStudent(ctx.app);
    await notifications.create({ userId: user.id, message: 'Invited', link: '/x', kind: 'invitation', refId: REF });
    await notifications.create({ userId: user.id, message: 'Invited again', link: '/y', kind: 'invitation', refId: REF });
    expect((await rowsOf(user.id)).map((row) => row.message)).toEqual(['Invited again']);
  });

  it('refuses a ref without a kind (the database requires one)', async () => {
    const { user } = await signUpStudent(ctx.app);
    await expect(notifications.create({ userId: user.id, message: 'Orphan', link: '/x', refId: REF })).rejects.toThrow(
      /needs a kind/,
    );
    expect(await rowsOf(user.id)).toEqual([]);
  });
});

describe('createMany', () => {
  it('inserts plain notifications for several users in one statement', async () => {
    const { user: amir } = await signUpStudent(ctx.app);
    const { user: alex } = await signUpStudent(ctx.app);
    await notifications.createMany([
      { userId: amir.id, message: 'Listing closed', link: '/my-projects?tab=all' },
      { userId: alex.id, message: 'Listing closed', link: '/my-projects?tab=all', kind: 'listing' },
      { userId: amir.id, message: 'Another listing closed', link: '/my-projects?tab=all' },
    ]);

    expect((await rowsOf(amir.id)).map((row) => [row.kind, row.ref_id, row.read_at]).sort()).toEqual([
      ['', null, null],
      ['', null, null],
    ]);
    expect((await rowsOf(amir.id)).map((row) => row.message).sort()).toEqual(['Another listing closed', 'Listing closed']);
    expect((await rowsOf(alex.id)).map((row) => [row.message, row.kind])).toEqual([['Listing closed', 'listing']]);
  });

  it('does nothing for an empty list', async () => {
    const { user } = await signUpStudent(ctx.app);
    await notifications.createMany([]);
    expect(await rowsOf(user.id)).toEqual([]);
  });
});

describe('createOrBump', () => {
  it('keeps one unread row per (user, kind, ref), updates it and moves it to the top', async () => {
    const { user } = await signUpStudent(ctx.app);
    const bump = (message: string, refId = REF) =>
      notifications.createOrBump({ userId: user.id, message, link: `/messages?application=${refId}`, kind: 'message', refId });

    await bump('First message');
    await notifications.create({ userId: user.id, message: 'Unrelated', link: '/passport' });
    await bump('Second message');
    await bump('Other thread', OTHER_REF);

    const latest = await notifications.listLatest(user.id, 10);
    expect(latest.map((item) => item.message)).toEqual(['Other thread', 'Second message', 'Unrelated']);
    expect(await notifications.countUnread(user.id)).toBe(3);
  });

  it('starts a new unread row once the previous one was read', async () => {
    const { user } = await signUpStudent(ctx.app);
    const input = { userId: user.id, message: 'New message', link: '/messages', kind: 'message', refId: REF };
    await notifications.createOrBump(input);
    await notifications.markRefRead(user.id, 'message', REF);
    await notifications.createOrBump({ ...input, message: 'Newer message' });

    const rows = await rowsOf(user.id);
    expect(rows.map((row) => [row.message, row.read_at === null])).toEqual([
      ['Newer message', true],
      ['New message', false],
    ]);
  });

  it('never creates duplicate unread rows under concurrent sends', async () => {
    const { user } = await signUpStudent(ctx.app);
    await Promise.all(
      Array.from({ length: 8 }, (_, index) =>
        notifications.createOrBump({ userId: user.id, message: `Message ${index}`, link: '/m', kind: 'message', refId: REF }),
      ),
    );
    expect(await rowsOf(user.id)).toHaveLength(1);
  });
});

describe('markOneRead', () => {
  it('marks only the caller’s notification, idempotently, and reports unknown or foreign ids', async () => {
    const { user } = await signUpStudent(ctx.app);
    const other = await signUpStudent(ctx.app, 'Someone Else');
    await notifications.create({ userId: user.id, message: 'Mine', link: '/a' });
    await notifications.create({ userId: user.id, message: 'Also mine', link: '/b' });
    await notifications.create({ userId: other.user.id, message: 'Theirs', link: '/c' });
    const [mine] = await rowsOf(user.id);
    const [theirs] = await rowsOf(other.user.id);

    expect(await notifications.markOneRead(user.id, mine?.id ?? '')).toBe(true);
    const firstReadAt = (await rowsOf(user.id))[0]?.read_at;
    expect(await notifications.markOneRead(user.id, mine?.id ?? '')).toBe(true);
    expect((await rowsOf(user.id))[0]?.read_at).toEqual(firstReadAt);
    expect(await notifications.countUnread(user.id)).toBe(1);

    expect(await notifications.markOneRead(user.id, theirs?.id ?? '')).toBe(false);
    expect(await notifications.countUnread(other.user.id)).toBe(1);
    expect(await notifications.markOneRead(user.id, UNKNOWN_ID)).toBe(false);
  });
});

describe('markRefRead and wasNotifiedSince', () => {
  it('reads only the matching (user, kind, ref) rows', async () => {
    const { user } = await signUpStudent(ctx.app);
    await notifications.createOrBump({ userId: user.id, message: 'Thread A', link: '/m', kind: 'message', refId: REF });
    await notifications.createOrBump({ userId: user.id, message: 'Thread B', link: '/m', kind: 'message', refId: OTHER_REF });
    await notifications.createOrBump({ userId: user.id, message: 'Invite', link: '/i', kind: 'invitation', refId: REF });

    await notifications.markRefRead(user.id, 'message', REF);

    const unread = (await rowsOf(user.id)).filter((row) => row.read_at === null).map((row) => row.message);
    expect(unread.sort()).toEqual(['Invite', 'Thread B']);
  });

  it('tells whether the user was notified about a ref since a moment, read or not', async () => {
    const { user } = await signUpStudent(ctx.app);
    const before = new Date(Date.now() - 60_000);
    await notifications.create({ userId: user.id, message: 'Invited', link: '/i', kind: 'invitation', refId: REF });
    await notifications.markRefRead(user.id, 'invitation', REF);

    expect(await notifications.wasNotifiedSince(user.id, 'invitation', REF, before)).toBe(true);
    expect(await notifications.wasNotifiedSince(user.id, 'invitation', OTHER_REF, before)).toBe(false);
    expect(await notifications.wasNotifiedSince(user.id, 'invitation', REF, new Date(Date.now() + 60_000))).toBe(false);
  });
});

describe('unread message threads (NotificationList.unreadMessages)', () => {
  async function worldWithApplication(): Promise<World & { applicationId: string }> {
    const world = await createWorld(ctx.app);
    const application = await applyTo(world.student, world.project.id);
    return { ...world, applicationId: application.id };
  }

  async function unreadMessagesOf(agent: World['student']['agent']): Promise<number> {
    const res = await agent.get('/api/notifications');
    expect(res.status).toBe(200);
    return res.body.data.unreadMessages;
  }

  it('is 0 without messages, and counts threads (not messages) with news from the other side', async () => {
    const { company, student, applicationId } = await worldWithApplication();
    expect(await unreadMessagesOf(student.agent)).toBe(0);
    expect(await unreadMessagesOf(company.agent)).toBe(0);

    await insertMessage(ctx.db, { applicationId, senderRole: 'company', senderId: company.user.id, minutesAgo: 5 });
    await insertMessage(ctx.db, { applicationId, senderRole: 'company', senderId: company.user.id, minutesAgo: 4 });

    expect(await unreadMessagesOf(student.agent)).toBe(1);
    expect(await unreadMessagesOf(company.agent)).toBe(0);
  });

  it('clears once the viewer’s side has read past the latest message', async () => {
    const { company, student, applicationId } = await worldWithApplication();
    await insertMessage(ctx.db, { applicationId, senderRole: 'student', senderId: student.user.id, minutesAgo: 10 });
    expect(await unreadMessagesOf(company.agent)).toBe(1);

    await markThreadRead(ctx.db, applicationId, 'company', 5);
    expect(await unreadMessagesOf(company.agent)).toBe(0);

    await insertMessage(ctx.db, { applicationId, senderRole: 'student', senderId: student.user.id, minutesAgo: 1 });
    expect(await unreadMessagesOf(company.agent)).toBe(1);
    await markThreadRead(ctx.db, applicationId, 'student');
    expect(await unreadMessagesOf(company.agent)).toBe(1);
  });

  it('counts every unread thread of the viewer and nobody else’s', async () => {
    const { company, student, project, applicationId } = await worldWithApplication();
    const secondProject = await postProject(company, { title: 'Second project for threads' });
    const second = await applyTo(student, secondProject.id);
    const otherCompany = await signUpCompany(ctx.app, 'Other Co', 'Olga Other');
    const otherProject = await postProject(otherCompany, { title: 'Someone else’s project' });
    const outsider = await signUpStudent(ctx.app, 'Outsider Student');
    const outsiderApp = await applyTo(outsider, otherProject.id);

    await insertMessage(ctx.db, { applicationId, senderRole: 'company' });
    await insertMessage(ctx.db, { applicationId: second.id, senderRole: 'company' });
    await insertMessage(ctx.db, { applicationId: outsiderApp.id, senderRole: 'student' });

    expect(await unreadMessagesOf(student.agent)).toBe(2);
    expect(await unreadMessagesOf(company.agent)).toBe(0);
    expect(await unreadMessagesOf(otherCompany.agent)).toBe(1);
    expect(await unreadMessagesOf(outsider.agent)).toBe(0);
    expect(project.id).not.toBe(secondProject.id);
  });
});
