import { describe, expect, it } from 'vitest';
import { navItemsFor, type NavItem } from './navLinks';

const labels = (items: readonly NavItem[]) => items.map((item) => item.label);
const active = (items: readonly NavItem[], pathname: string) =>
  items.filter((item) => item.isActive(pathname)).map((item) => item.label);

describe('navItemsFor', () => {
  it('gives each role its v0.0.2 items', () => {
    expect(labels(navItemsFor('student'))).toEqual(['Projects', 'My Projects', 'Messages', 'Skill Passport', 'Profile']);
    expect(labels(navItemsFor('company'))).toEqual(['Projects', 'Company Console', 'Find Talent', 'Messages', 'Create Project']);
    expect(labels(navItemsFor(undefined))).toEqual(['Projects', 'For Companies']);
  });

  it('puts the messages badge only on Messages', () => {
    const badged = navItemsFor('company').filter((item) => item.badge === 'messages');
    expect(badged.map((item) => item.to)).toEqual(['/messages']);
  });

  it('highlights Company Console on /company/** except Create Project and Find Talent', () => {
    const company = navItemsFor('company');
    expect(active(company, '/company')).toEqual(['Company Console']);
    expect(active(company, '/company/projects/abc')).toEqual(['Company Console']);
    expect(active(company, '/company/projects/new')).toEqual(['Create Project']);
    expect(active(company, '/company/talent')).toEqual(['Find Talent']);
    expect(active(company, '/company/talent/anything')).toEqual(['Find Talent']);
    expect(active(company, '/messages')).toEqual(['Messages']);
    expect(active(company, '/companies/c1')).toEqual([]);
  });

  it('highlights student items by prefix', () => {
    const student = navItemsFor('student');
    expect(active(student, '/profile/edit')).toEqual(['Profile']);
    expect(active(student, '/projects/p1')).toEqual(['Projects']);
    expect(active(student, '/messages')).toEqual(['Messages']);
  });
});
