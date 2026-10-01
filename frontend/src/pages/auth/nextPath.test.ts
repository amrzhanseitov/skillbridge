import { describe, expect, it } from 'vitest';
import { resolveNextPath } from './nextPath';

describe('resolveNextPath', () => {
  it('keeps same-origin paths with query and hash', () => {
    expect(resolveNextPath('/my-projects?tab=active')).toBe('/my-projects?tab=active');
    expect(resolveNextPath('/projects/p1#apply')).toBe('/projects/p1#apply');
    expect(resolveNextPath('/a/../profile')).toBe('/profile');
  });

  it('rejects anything that could leave the app', () => {
    expect(resolveNextPath(null)).toBeNull();
    expect(resolveNextPath('')).toBeNull();
    expect(resolveNextPath('https://evil.com')).toBeNull();
    expect(resolveNextPath('//evil.com')).toBeNull();
    expect(resolveNextPath('/\\evil.com')).toBeNull();
    // The URL parser strips tabs/newlines, turning these into "//evil.com".
    expect(resolveNextPath('/\t/evil.com')).toBeNull();
    expect(resolveNextPath('/\n/evil.com')).toBeNull();
    expect(resolveNextPath('/%2F/evil.com')).toBe('/%2F/evil.com');
  });
});
