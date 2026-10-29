import type { ChangePasswordInput } from '../../api/types';
import { newPasswordError, type FieldErrors } from '../auth/authValidation';

export interface PasswordChangeValues {
  readonly currentPassword: string;
  readonly newPassword: string;
  readonly confirmPassword: string;
}

export type PasswordField = keyof PasswordChangeValues;

/** Form order, for focusing the first invalid field. */
export const PASSWORD_FIELDS: readonly PasswordField[] = ['currentPassword', 'newPassword', 'confirmPassword'];

export const EMPTY_PASSWORD_CHANGE: PasswordChangeValues = { currentPassword: '', newPassword: '', confirmPassword: '' };

function newPasswordIssue(values: PasswordChangeValues): string | undefined {
  const lengthIssue = newPasswordError(values.newPassword);
  if (lengthIssue) return lengthIssue;
  return values.newPassword === values.currentPassword ? 'Choose a password different from the current one' : undefined;
}

/** The same rules as the server (`ChangePasswordSchema`), plus the confirmation that never leaves the browser. */
export function validatePasswordChange(values: PasswordChangeValues): FieldErrors<PasswordField> {
  const issues: Record<PasswordField, string | undefined> = {
    currentPassword: values.currentPassword ? undefined : 'Enter your current password',
    newPassword: newPasswordIssue(values),
    confirmPassword: values.confirmPassword === values.newPassword ? undefined : 'Passwords do not match',
  };
  return Object.fromEntries(Object.entries(issues).filter(([, message]) => message)) as FieldErrors<PasswordField>;
}

/** Passwords are sent exactly as typed (spaces count), like on sign-up. */
export function toChangePasswordInput(values: PasswordChangeValues): ChangePasswordInput {
  return { currentPassword: values.currentPassword, newPassword: values.newPassword };
}

/** "Password changed. 2 other devices were signed out." (just the prefix when there were none). */
export function signedOutMessage(prefix: string, signedOut: number): string {
  if (signedOut === 0) return prefix;
  return signedOut === 1
    ? `${prefix}. 1 other device was signed out.`
    : `${prefix}. ${signedOut} other devices were signed out.`;
}
