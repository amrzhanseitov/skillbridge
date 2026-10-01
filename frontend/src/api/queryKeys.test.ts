import { QueryClient } from '@tanstack/react-query';
import { describe, expect, it, vi } from 'vitest';
import { INVALIDATE, invalidateGroup, qk } from './queryKeys';

function startsWith(key: readonly unknown[], prefix: readonly unknown[]): boolean {
  return prefix.every((part, index) => key[index] === part);
}

describe('query keys', () => {
  it('nests the v0.0.2 keys under the prefixes that invalidate them', () => {
    expect(startsWith(qk.talentSearch({ q: 'x' }), qk.talent)).toBe(true);
    expect(startsWith(qk.shortlistEntries({}), qk.shortlist)).toBe(true);
    expect(startsWith(qk.shortlistMarks, qk.shortlist)).toBe(true);
    expect(startsWith(qk.talentSearch({}), qk.shortlist)).toBe(false);
    expect(startsWith(qk.myInvitations('all'), qk.invitations)).toBe(true);
    expect(startsWith(qk.companyInvitations({ projectId: 'p' }), qk.invitations)).toBe(true);
    expect(startsWith(qk.thread('a1'), qk.messages)).toBe(true);
    expect(startsWith(qk.messageThreads, qk.messages)).toBe(true);
    expect(startsWith(qk.events('a1'), qk.applications)).toBe(true);
    expect(startsWith(qk.recommended(3), qk.projects)).toBe(true);
    expect(startsWith(qk.companyPublic('c1'), qk.companies)).toBe(true);
    expect(qk.certificate('a1b2c3d4e5f6')).toEqual(['certificates', 'A1B2C3D4E5F6']);
  });

  it('follows the invalidation contract', () => {
    expect(INVALIDATE.shortlist).toEqual([qk.shortlist]);
    expect(INVALIDATE.invitation).toEqual(expect.arrayContaining([qk.invitations, qk.talent, qk.projects, qk.notifications]));
    expect(INVALIDATE.threadRead).toEqual(expect.arrayContaining([qk.messages, qk.notifications]));
    expect(INVALIDATE.workflow).toEqual(expect.arrayContaining([qk.applications, qk.projects, qk.messages, qk.notifications]));
  });

  it('invalidates every key of a group', async () => {
    const queryClient = new QueryClient();
    const spy = vi.spyOn(queryClient, 'invalidateQueries');
    await invalidateGroup(queryClient, 'threadRead');
    expect(spy).toHaveBeenCalledWith({ queryKey: qk.messages });
    expect(spy).toHaveBeenCalledWith({ queryKey: qk.notifications });
    expect(spy).toHaveBeenCalledTimes(2);
  });

  it('refetches only the shortlist, not the Talent search, after a shortlist change', async () => {
    const queryClient = new QueryClient();
    queryClient.setQueryData(qk.talentSearch({ q: 'react' }), { items: [] });
    queryClient.setQueryData(qk.shortlistMarks, []);
    await invalidateGroup(queryClient, 'shortlist');
    expect(queryClient.getQueryState(qk.shortlistMarks)?.isInvalidated).toBe(true);
    expect(queryClient.getQueryState(qk.talentSearch({ q: 'react' }))?.isInvalidated).toBe(false);
  });
});
