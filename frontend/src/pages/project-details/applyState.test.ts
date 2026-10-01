import { describe, expect, it } from 'vitest';
import type { AuthUser } from '../../api/types';
import { companyUser, studentUser } from '../../test/render';
import { applicationHelperText, isAcceptingApplications, loginPathFor, resolveApplyState, type ApplyStateProject } from './applyState';

const TODAY = '2026-09-24';

const project: ApplyStateProject = {
  status: 'open',
  deadline: '2026-10-15',
  company: {
    id: companyUser.company?.id ?? 'c1',
    name: 'Stripe',
    logoUrl: null,
    isVerified: true,
    industry: 'Financial Technology',
    description: '',
    website: '',
    tagline: '',
    headquarters: '',
    teamSize: '',
  },
  myApplication: null,
};

const otherCompanyUser: AuthUser = { ...companyUser, id: 'u-brex', company: { id: 'c-brex', name: 'Brex' } };

describe('isAcceptingApplications', () => {
  it('is true for open projects until the end of the deadline day', () => {
    expect(isAcceptingApplications(project, TODAY)).toBe(true);
    expect(isAcceptingApplications({ ...project, deadline: TODAY }, TODAY)).toBe(true);
  });

  it('is false for closed projects or a passed deadline', () => {
    expect(isAcceptingApplications({ ...project, status: 'closed' }, TODAY)).toBe(false);
    expect(isAcceptingApplications({ ...project, deadline: '2026-09-23' }, TODAY)).toBe(false);
  });
});

describe('resolveApplyState', () => {
  it('waits for the session', () => {
    expect(resolveApplyState(undefined, project, TODAY)).toEqual({ kind: 'loading' });
  });

  it('sends anonymous visitors to sign in', () => {
    expect(resolveApplyState(null, project, TODAY)).toEqual({ kind: 'anonymous' });
  });

  it('lets a student without an application apply', () => {
    expect(resolveApplyState(studentUser, project, TODAY)).toEqual({ kind: 'apply' });
  });

  it('shows the application status to a student who applied, even after the deadline', () => {
    const applied = { ...project, deadline: '2026-01-01', myApplication: { id: 'a1', status: 'in_progress' as const } };
    expect(resolveApplyState(studentUser, applied, TODAY)).toEqual({ kind: 'applied', status: 'in_progress' });
  });

  it('lets a student re-apply after withdrawing', () => {
    const withdrawn = { ...project, myApplication: { id: 'a1', status: 'withdrawn' as const } };
    expect(resolveApplyState(studentUser, withdrawn, TODAY)).toEqual({ kind: 'apply' });
  });

  it('gives the owning company a management link, even when closed', () => {
    expect(resolveApplyState(companyUser, project, TODAY)).toEqual({ kind: 'owner' });
    expect(resolveApplyState(companyUser, { ...project, status: 'closed' }, TODAY)).toEqual({ kind: 'owner' });
  });

  it('blocks other company accounts', () => {
    expect(resolveApplyState(otherCompanyUser, project, TODAY)).toEqual({ kind: 'company' });
  });

  it('closes applications for closed projects and passed deadlines', () => {
    expect(resolveApplyState(studentUser, { ...project, status: 'closed' }, TODAY)).toEqual({ kind: 'closed' });
    expect(resolveApplyState(null, { ...project, deadline: '2026-09-01' }, TODAY)).toEqual({ kind: 'closed' });
    expect(resolveApplyState(otherCompanyUser, { ...project, status: 'closed' }, TODAY)).toEqual({ kind: 'closed' });
  });
});

describe('apply helpers', () => {
  it('describes every application status in one line', () => {
    expect(applicationHelperText('applied')).toBe('Your application is being reviewed');
    expect(applicationHelperText('submitted')).toMatch(/review/);
  });

  it('builds the sign-in link back to the project', () => {
    expect(loginPathFor('abc-123')).toBe('/login?next=/projects/abc-123');
  });
});

describe('pending invitations', () => {
  const invitation = {
    id: 'inv-1',
    message: 'We would love to have you.',
    createdAt: '2026-09-20T10:00:00.000Z',
    expiresOn: '2026-10-04',
    invitedBy: { fullName: 'Sarah Chen', avatarUrl: null },
  };

  it('replaces Apply for an invited student without an application', () => {
    expect(resolveApplyState(studentUser, { ...project, myInvitation: invitation }, TODAY)).toEqual({ kind: 'invited' });
    expect(resolveApplyState(studentUser, { ...project, myInvitation: null }, TODAY)).toEqual({ kind: 'apply' });
  });

  it('keeps the application status first', () => {
    const applied = { ...project, myInvitation: invitation, myApplication: { id: 'a1', status: 'in_progress' as const } };
    expect(resolveApplyState(studentUser, applied, TODAY)).toEqual({ kind: 'applied', status: 'in_progress' });
  });
});
