import { describe, expect, it } from 'vitest';
import { conversationPath, defaultInviteMessage, initialProject, inviteOptions, quotaLine, quotaReached } from './invitationCopy';
import { makeProjectRow } from './testFixtures';

describe('invitation helpers', () => {
  const projects = [
    makeProjectRow({ id: 'a', title: 'A' }),
    makeProjectRow({ id: 'b', title: 'B' }),
    makeProjectRow({ id: 'c', title: 'C', status: 'closed' }),
    makeProjectRow({ id: 'd', title: 'D', isExpired: true }),
  ];

  it('keeps open, not expired projects and flags unavailable ones', () => {
    expect(inviteOptions(projects, [{ projectId: 'a', reason: 'declined' }])).toEqual([
      { id: 'a', title: 'A', unavailable: 'declined your invitation' },
      { id: 'b', title: 'B', unavailable: null },
    ]);
  });

  it('preselects the requested project only when it is available', () => {
    const options = inviteOptions(projects, [{ projectId: 'a', reason: 'already_applied' }]);
    expect(initialProject(options, 'a')).toBe('b');
    expect(initialProject(options, 'b')).toBe('b');
    expect(initialProject(options, undefined)).toBe('b');
    expect(initialProject(inviteOptions(projects.slice(2), []), undefined)).toBe('');
  });

  it('links to the conversation of an application', () => {
    expect(conversationPath('00000000-0000-4000-8000-0000000000e1')).toBe('/messages?application=00000000-0000-4000-8000-0000000000e1');
    expect(conversationPath('a b')).toBe('/messages?application=a%20b');
  });

  it('greets by first name', () => {
    expect(defaultInviteMessage('Amir Zhanseitov').startsWith('Hi Amir, ')).toBe(true);
    expect(defaultInviteMessage('  ').startsWith('Hi, ')).toBe(true);
  });

  it('describes and checks the quota', () => {
    expect(quotaLine({ pending: 2, limit: 30, sentLast24h: 9, dailyLimit: null })).toBe('2 of 30 pending invitations');
    expect(quotaReached({ pending: 2, limit: 30, sentLast24h: 9, dailyLimit: null })).toBe(false);
    expect(quotaReached({ pending: 1, limit: 5, sentLast24h: 20, dailyLimit: 20 })).toBe(true);
    expect(quotaReached({ pending: 5, limit: 5, sentLast24h: 5, dailyLimit: 20 })).toBe(true);
  });
});
