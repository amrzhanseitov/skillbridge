import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  applicationsApi,
  certificatesApi,
  companyApi,
  companyPublicApi,
  invitationsApi,
  messagesApi,
  notificationsApi,
  projectsApi,
  shortlistApi,
  studentsApi,
  talentApi,
} from './endpoints';

interface Captured {
  readonly url: string;
  readonly method: string;
  readonly body: unknown;
}

let fetchMock: ReturnType<typeof vi.fn>;

function respond(data: unknown, meta?: unknown) {
  fetchMock.mockResolvedValueOnce(
    new Response(JSON.stringify({ success: true, data, error: null, ...(meta ? { meta } : {}) }), { status: 200 }),
  );
}

function lastCall(): Captured {
  const [url, init] = fetchMock.mock.calls.at(-1) as [string, RequestInit | undefined];
  const raw = init?.body;
  return { url, method: init?.method ?? 'GET', body: typeof raw === 'string' ? JSON.parse(raw) : raw };
}

beforeEach(() => {
  fetchMock = vi.fn();
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('v0.0.2 endpoints', () => {
  it('searches talent with the query string and unwraps the page', async () => {
    respond([], { total: 0, page: 2, limit: 12 });
    const page = await talentApi.search({ q: 'react', verifiedOnly: true, forProject: 'p1', page: 2 });
    expect(lastCall()).toMatchObject({ url: '/api/company/talent?q=react&verifiedOnly=true&forProject=p1&page=2', method: 'GET' });
    expect(page).toEqual({ items: [], meta: { total: 0, page: 2, limit: 12 } });
  });

  it('upserts and removes shortlist rows with PUT and DELETE', async () => {
    const entry = { studentId: 's1', note: 'n', tags: ['a'], updatedAt: '2026-09-26T10:00:00.000Z' };
    respond({ entry });
    await expect(shortlistApi.save('s1', { note: 'n', tags: ['a'] })).resolves.toEqual(entry);
    expect(lastCall()).toEqual({ url: '/api/company/shortlist/s1', method: 'PUT', body: { note: 'n', tags: ['a'] } });

    respond({ ok: true });
    await shortlistApi.remove('s/1');
    expect(lastCall()).toMatchObject({ url: '/api/company/shortlist/s%2F1', method: 'DELETE' });

    respond([]);
    await shortlistApi.list({ tag: 'frontend' });
    expect(lastCall().url).toBe('/api/company/shortlist?tag=frontend');
  });

  it('covers the invitation flow for both sides', async () => {
    respond({ invitation: { id: 'i1' } });
    await expect(invitationsApi.invite('p1', { studentId: 's1', message: 'Hi' })).resolves.toEqual({ id: 'i1' });
    expect(lastCall()).toEqual({ url: '/api/company/projects/p1/invitations', method: 'POST', body: { studentId: 's1', message: 'Hi' } });

    respond({ items: [], quota: {}, unavailableProjects: [] });
    await invitationsApi.companyList({ studentId: 's1' });
    expect(lastCall().url).toBe('/api/company/invitations?studentId=s1');

    respond({ invitation: { id: 'i1' } });
    await invitationsApi.cancel('i1');
    expect(lastCall()).toMatchObject({ url: '/api/company/invitations/i1/cancel', method: 'POST' });

    respond([]);
    await invitationsApi.mine();
    expect(lastCall().url).toBe('/api/me/invitations?status=all');

    respond({ application: { id: 'a1' } });
    await expect(invitationsApi.accept('i1')).resolves.toEqual({ id: 'a1' });
    expect(lastCall()).toEqual({ url: '/api/invitations/i1/accept', method: 'POST', body: {} });

    respond({ invitation: { id: 'i1' } });
    await invitationsApi.decline('i1', { reason: 'busy', blockCompany: true });
    expect(lastCall()).toEqual({ url: '/api/invitations/i1/decline', method: 'POST', body: { reason: 'busy', blockCompany: true } });
  });

  it('reads, sends, marks and reports messages', async () => {
    respond({ items: [], unreadTotal: 0 });
    await messagesApi.threads();
    expect(lastCall().url).toBe('/api/messages/threads');

    respond({ items: [] });
    await messagesApi.thread('a1', '2026-09-26T10:00:00.000Z');
    expect(lastCall().url).toBe('/api/applications/a1/messages?after=2026-09-26T10%3A00%3A00.000Z');

    respond({ message: { id: 'm1' } });
    await expect(messagesApi.send('a1', { body: 'Hello' })).resolves.toEqual({ id: 'm1' });
    expect(lastCall()).toEqual({ url: '/api/applications/a1/messages', method: 'POST', body: { body: 'Hello' } });

    respond({ ok: true });
    await messagesApi.markRead('a1');
    expect(lastCall()).toMatchObject({ url: '/api/applications/a1/messages/read', method: 'POST' });

    respond({ ok: true });
    await messagesApi.report('m1', { reason: 'spam' });
    expect(lastCall()).toEqual({ url: '/api/messages/m1/report', method: 'POST', body: { reason: 'spam' } });
  });

  it('adds the workflow actions to applications (decline stays backward compatible)', async () => {
    respond({ applicant: { id: 'a1' } });
    await applicationsApi.decline('a1');
    expect(lastCall()).toEqual({ url: '/api/applications/a1/decline', method: 'POST', body: {} });

    respond({ applicant: { id: 'a1' } });
    await applicationsApi.decline('a1', { reason: 'Position filled' });
    expect(lastCall().body).toEqual({ reason: 'Position filled' });

    respond({ applicant: { id: 'a1' } });
    await applicationsApi.requestChanges('a1', { note: 'Please add the error states.' });
    expect(lastCall()).toMatchObject({ url: '/api/applications/a1/request-changes', method: 'POST' });

    respond({ applicant: { id: 'a1' } });
    await applicationsApi.end('a1', { reason: 'The project was cancelled.' });
    expect(lastCall()).toMatchObject({ url: '/api/applications/a1/end', method: 'POST' });

    respond({ application: { id: 'a1' } });
    await applicationsApi.leave('a1');
    expect(lastCall()).toEqual({ url: '/api/applications/a1/leave', method: 'POST', body: {} });

    respond([]);
    await applicationsApi.events('a1');
    expect(lastCall()).toMatchObject({ url: '/api/applications/a1/events', method: 'GET' });
  });

  it('adds visibility and blocks to students', async () => {
    respond({ visibility: { discoverable: true } });
    await expect(studentsApi.updateVisibility({ discoverable: true })).resolves.toEqual({ discoverable: true });
    expect(lastCall()).toEqual({ url: '/api/me/visibility', method: 'PATCH', body: { discoverable: true } });

    respond({ visibility: {} });
    await studentsApi.blockCompany('c1');
    expect(lastCall()).toMatchObject({ url: '/api/me/blocks/c1', method: 'PUT' });

    respond({ visibility: {} });
    await studentsApi.unblockCompany('c1');
    expect(lastCall()).toMatchObject({ url: '/api/me/blocks/c1', method: 'DELETE' });
  });

  it('adds project edits, logo, recommendations, public pages and per-item read', async () => {
    respond({ project: { id: 'p1' } });
    await companyApi.updateProject('p1', { deadline: '2026-11-30' });
    expect(lastCall()).toEqual({ url: '/api/company/projects/p1', method: 'PATCH', body: { deadline: '2026-11-30' } });

    respond({ logoUrl: '/uploads/logos/x.png' });
    await expect(companyApi.uploadLogo(new Blob(['x'], { type: 'image/png' }))).resolves.toBe('/uploads/logos/x.png');
    expect(lastCall()).toMatchObject({ url: '/api/company/logo', method: 'POST' });

    respond({ logoUrl: null });
    await companyApi.removeLogo();
    expect(lastCall()).toMatchObject({ url: '/api/company/logo', method: 'DELETE' });

    respond([]);
    await projectsApi.recommended(3);
    expect(lastCall().url).toBe('/api/projects/recommended?limit=3');

    respond({});
    await companyPublicApi.get('c1');
    expect(lastCall().url).toBe('/api/companies/c1');

    respond({});
    await certificatesApi.get('A1B2C3D4E5F6');
    expect(lastCall().url).toBe('/api/certificates/A1B2C3D4E5F6');

    respond({ unreadCount: 1 });
    await expect(notificationsApi.read('n1')).resolves.toEqual({ unreadCount: 1 });
    expect(lastCall()).toMatchObject({ url: '/api/notifications/n1/read', method: 'POST' });
  });
});
