import { describe, expect, it } from 'vitest';
import { signedOutMessage, toChangePasswordInput, validatePasswordChange } from './passwordChange';

const VALID = { currentPassword: 'skillbridge', newPassword: 'battery-staple-77', confirmPassword: 'battery-staple-77' };

describe('validatePasswordChange', () => {
  it('accepts a valid change', () => {
    expect(validatePasswordChange(VALID)).toEqual({});
  });

  it('asks for every field and applies the register length rules', () => {
    expect(validatePasswordChange({ currentPassword: '', newPassword: 'short', confirmPassword: '' })).toEqual({
      currentPassword: 'Enter your current password',
      newPassword: 'Password must be at least 8 characters',
      confirmPassword: 'Passwords do not match',
    });
    expect(validatePasswordChange({ ...VALID, newPassword: 'x'.repeat(129), confirmPassword: 'x'.repeat(129) })).toEqual({
      newPassword: 'Password must be at most 128 characters',
    });
  });

  it('refuses reusing the current password and a mismatched confirmation', () => {
    expect(validatePasswordChange({ ...VALID, newPassword: 'skillbridge', confirmPassword: 'skillbridge' })).toEqual({
      newPassword: 'Choose a password different from the current one',
    });
    expect(validatePasswordChange({ ...VALID, confirmPassword: 'battery-staple-78' })).toEqual({
      confirmPassword: 'Passwords do not match',
    });
  });
});

describe('toChangePasswordInput', () => {
  it('sends the passwords untrimmed and never the confirmation', () => {
    expect(toChangePasswordInput({ ...VALID, newPassword: ' spaced out ', confirmPassword: ' spaced out ' })).toEqual({
      currentPassword: 'skillbridge',
      newPassword: ' spaced out ',
    });
  });
});

describe('signedOutMessage', () => {
  it('says how many other devices were signed out', () => {
    expect(signedOutMessage('Password changed', 0)).toBe('Password changed');
    expect(signedOutMessage('Password changed', 1)).toBe('Password changed. 1 other device was signed out.');
    expect(signedOutMessage('Done', 3)).toBe('Done. 3 other devices were signed out.');
  });
});
