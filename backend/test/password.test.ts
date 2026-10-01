import { describe, expect, it } from 'vitest';
import { hashPassword, verifyPassword } from '../src/modules/auth/password.js';

describe('password hashing', () => {
  it('produces a salted hash that differs from the password and between calls', async () => {
    const first = await hashPassword('correct-horse-42');
    const second = await hashPassword('correct-horse-42');
    expect(first).not.toContain('correct-horse-42');
    expect(first).not.toEqual(second);
    expect(first.startsWith('scrypt$')).toBe(true);
  });

  it('verifies the right password and rejects a wrong one', async () => {
    const hash = await hashPassword('correct-horse-42');
    await expect(verifyPassword('correct-horse-42', hash)).resolves.toBe(true);
    await expect(verifyPassword('wrong-password', hash)).resolves.toBe(false);
  });

  it('rejects malformed stored hashes instead of throwing', async () => {
    await expect(verifyPassword('anything', 'not-a-hash')).resolves.toBe(false);
    await expect(verifyPassword('anything', 'scrypt$1$2$3$bad$bad')).resolves.toBe(false);
  });
});
