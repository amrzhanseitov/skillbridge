import { describe, expect, it } from 'vitest';
import {
  canSeeGpa,
  canViewProfile,
  companyCanReach,
  companyCanReachStudent,
  demoStudentsVisibleTo,
  discoverableBy,
  hidesDemoStudents,
  notBlockedBy,
  type ProfileViewer,
  relatedTo,
} from '../src/modules/shared/privacy.js';

const anonymous: ProfileViewer = { kind: 'anonymous' };
const owner: ProfileViewer = { kind: 'owner' };
const otherStudent: ProfileViewer = { kind: 'student' };
const unrelatedCompany: ProfileViewer = { kind: 'company', related: false, blocked: false };
const relatedCompany: ProfileViewer = { kind: 'company', related: true, blocked: false };
const blockedRelatedCompany: ProfileViewer = { kind: 'company', related: true, blocked: true };
const blockedCompany: ProfileViewer = { kind: 'company', related: false, blocked: true };

describe('canViewProfile (viewer matrix)', () => {
  it.each([
    ['anonymous', anonymous],
    ['owner', owner],
    ['another student', otherStudent],
    ['an unrelated company', unrelatedCompany],
    ['a related company', relatedCompany],
    ['a blocked company', blockedCompany],
  ])('a public profile is visible to %s', (_label, viewer) => {
    expect(canViewProfile('public', viewer)).toBe(true);
  });

  it.each([
    ['anonymous', anonymous, false],
    ['owner', owner, true],
    ['another student', otherStudent, false],
    ['an unrelated company', unrelatedCompany, false],
    ['a related company', relatedCompany, true],
    ['a related company the student blocked', blockedRelatedCompany, false],
    ['a blocked unrelated company', blockedCompany, false],
  ])('a private profile, viewed by %s → %s', (_label, viewer, expected) => {
    expect(canViewProfile('private', viewer)).toBe(expected);
  });
});

describe('canSeeGpa', () => {
  it('shows GPA to every viewer when the student allows it', () => {
    for (const viewer of [anonymous, owner, otherStudent, unrelatedCompany, relatedCompany]) {
      expect(canSeeGpa(true, viewer)).toBe(true);
    }
  });

  it('hides GPA from everyone except the owner when show_gpa is false (related companies too)', () => {
    expect(canSeeGpa(false, owner)).toBe(true);
    for (const viewer of [anonymous, otherStudent, unrelatedCompany, relatedCompany]) {
      expect(canSeeGpa(false, viewer)).toBe(false);
    }
  });
});

describe('companyCanReachStudent (pure reach rule)', () => {
  const discoverablePublic = { discoverable: true, profileVisibility: 'public' } as const;
  const hidden = { discoverable: false, profileVisibility: 'public' } as const;
  const privateProfile = { discoverable: false, profileVisibility: 'private' } as const;

  it('reaches a discoverable public student or a related one', () => {
    expect(companyCanReachStudent({ related: false, blocked: false }, discoverablePublic)).toBe(true);
    expect(companyCanReachStudent({ related: true, blocked: false }, hidden)).toBe(true);
    expect(companyCanReachStudent({ related: true, blocked: false }, privateProfile)).toBe(true);
  });

  it('never reaches an unrelated student who did not opt in', () => {
    expect(companyCanReachStudent({ related: false, blocked: false }, hidden)).toBe(false);
    expect(companyCanReachStudent({ related: false, blocked: false }, privateProfile)).toBe(false);
  });

  it('lets a block win over both branches', () => {
    expect(companyCanReachStudent({ related: false, blocked: true }, discoverablePublic)).toBe(false);
    expect(companyCanReachStudent({ related: true, blocked: true }, discoverablePublic)).toBe(false);
  });
});

describe('hidesDemoStudents', () => {
  it('hides demo students from real companies in production only', () => {
    expect(hidesDemoStudents('production', false)).toBe(true);
    expect(hidesDemoStudents('production', true)).toBe(false);
    expect(hidesDemoStudents('development', false)).toBe(false);
    expect(hidesDemoStudents('test', false)).toBe(false);
  });
});

describe('SQL fragments', () => {
  it('embed the given placeholder and the documented aliases', () => {
    expect(notBlockedBy('$2')).toContain('cb.company_id = $2');
    expect(relatedTo('$3')).toContain("ra.status <> 'withdrawn'");
    expect(relatedTo('$3')).toContain('rp.company_id = $3');
    expect(discoverableBy('$1')).toContain('sp.is_discoverable');
    expect(companyCanReach('$4')).toContain(notBlockedBy('$4'));
    expect(companyCanReach('$4')).toContain(relatedTo('$4'));
  });

  it('drops the demo filter outside production', () => {
    expect(demoStudentsVisibleTo('development', '$1')).toBe('TRUE');
    expect(demoStudentsVisibleTo('test', '$1')).toBe('TRUE');
    expect(demoStudentsVisibleTo('production', '$5')).toContain('u.is_demo');
    expect(demoStudentsVisibleTo('production', '$5')).toContain('$5');
  });

  it.each(['1', '$0', '$x', '$1; DROP TABLE users', "' OR 1=1 --", '$1234'])(
    'refuses anything but a numbered placeholder (%j)',
    (param) => {
      expect(() => companyCanReach(param)).toThrow(/placeholder/);
      expect(() => demoStudentsVisibleTo('production', param)).toThrow(/placeholder/);
    },
  );
});
