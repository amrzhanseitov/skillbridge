import { describe, expect, it } from 'vitest';
import { isHttpUrl, safeHttpUrl } from './url';

describe('isHttpUrl / safeHttpUrl', () => {
  it('accepts absolute http(s) links with a host', () => {
    expect(isHttpUrl('https://github.com/amir/repo')).toBe(true);
    expect(isHttpUrl('http://localhost:3000/demo')).toBe(true);
    expect(safeHttpUrl('https://stripe.com')).toBe('https://stripe.com/');
  });

  it.each(['javascript:alert(1)', 'data:text/html,hi', 'ftp://files.example.com', 'github.com/amir', 'https://', ''])(
    'rejects %j',
    (value) => {
      expect(isHttpUrl(value)).toBe(false);
      expect(safeHttpUrl(value)).toBeNull();
    },
  );
});
