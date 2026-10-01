import { describe, expect, it } from 'vitest';
import { homePathFor, safeNextPath } from './useAuth';

const ORIGIN = 'http://localhost:5173';

describe('safeNextPath', () => {
  it('keeps same-app relative paths with query and hash', () => {
    expect(safeNextPath('/projects', ORIGIN)).toBe('/projects');
    expect(safeNextPath('/projects/abc?tab=active#top', ORIGIN)).toBe('/projects/abc?tab=active#top');
  });

  it.each([
    ['//evil.com'],
    ['/\\evil.com'],
    ['/\t/evil.com'],
    ['/\n/evil.com'],
    ['\t//evil.com'],
    ['https://evil.com/projects'],
    ['javascript:alert(1)'],
    ['projects'],
    [''],
  ])('rejects %j', (next) => {
    expect(safeNextPath(next, ORIGIN)).toBeNull();
  });

  it('rejects a missing value', () => {
    expect(safeNextPath(null, ORIGIN)).toBeNull();
  });
});

describe('homePathFor', () => {
  it('sends companies to the console and everyone else to the marketplace', () => {
    expect(homePathFor('company')).toBe('/company');
    expect(homePathFor('student')).toBe('/projects');
    expect(homePathFor(undefined)).toBe('/projects');
  });
});
