import { isApiError } from '../../api/client';
import type { LoginInput, RegisterInput, UserRole } from '../../api/types';

/** Mirrors backend/src/modules/auth/auth-schemas.ts. */
export const AUTH_LIMITS = { name: 120, email: 254, passwordMin: 8, passwordMax: 128, companyName: 120 } as const;

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export interface LoginValues {
  readonly email: string;
  readonly password: string;
}

export interface SignupValues extends LoginValues {
  readonly role: UserRole;
  readonly fullName: string;
  readonly companyName: string;
}

export type FieldErrors<F extends string> = Partial<Record<F, string>>;
export type LoginField = keyof LoginValues;
export type SignupField = 'fullName' | 'companyName' | 'email' | 'password';

function emailError(raw: string): string | undefined {
  const email = raw.trim();
  if (!email) return 'Enter your email';
  if (email.length > AUTH_LIMITS.email) return `Email must be at most ${AUTH_LIMITS.email} characters`;
  return EMAIL_PATTERN.test(email) ? undefined : 'Enter a valid email address';
}

function requiredText(raw: string, max: number, missing: string, label: string): string | undefined {
  const value = raw.trim();
  if (!value) return missing;
  return value.length > max ? `${label} must be at most ${max} characters` : undefined;
}

/** The register rules for a new password (8–128 characters), shared with Account settings. */
export function newPasswordError(password: string): string | undefined {
  if (password.length < AUTH_LIMITS.passwordMin) return `Password must be at least ${AUTH_LIMITS.passwordMin} characters`;
  if (password.length > AUTH_LIMITS.passwordMax) return `Password must be at most ${AUTH_LIMITS.passwordMax} characters`;
  return undefined;
}

/** Drops the fields without a message. */
function compact<F extends string>(errors: Readonly<Record<F, string | undefined>>): FieldErrors<F> {
  return Object.fromEntries(Object.entries(errors).filter(([, message]) => typeof message === 'string')) as FieldErrors<F>;
}

export function validateLogin(values: LoginValues): FieldErrors<LoginField> {
  return compact<LoginField>({
    email: emailError(values.email),
    password: values.password ? undefined : 'Enter your password',
  });
}

export function validateSignup(values: SignupValues): FieldErrors<SignupField> {
  return compact<SignupField>({
    fullName: requiredText(values.fullName, AUTH_LIMITS.name, 'Enter your full name', 'Full name'),
    companyName:
      values.role === 'company'
        ? requiredText(values.companyName, AUTH_LIMITS.companyName, 'Enter your company name', 'Company name')
        : undefined,
    email: emailError(values.email),
    password: newPasswordError(values.password),
  });
}

export function toLoginInput(values: LoginValues): LoginInput {
  return { email: values.email.trim(), password: values.password };
}

export function toRegisterInput(values: SignupValues): RegisterInput {
  const base = {
    fullName: values.fullName.trim(),
    email: values.email.trim(),
    password: values.password,
    role: values.role,
  };
  return values.role === 'company' ? { ...base, companyName: values.companyName.trim() } : base;
}

export function hasFieldErrors<F extends string>(errors: FieldErrors<F>): boolean {
  return Object.keys(errors).length > 0;
}

/** First field (in form order) that has an error. */
export function firstInvalid<F extends string>(errors: FieldErrors<F>, order: readonly F[]): F | undefined {
  return order.find((field) => errors[field]);
}

/** API validation `details` mapped onto the given form fields. */
export function apiFieldErrors<F extends string>(error: unknown, fields: readonly F[]): FieldErrors<F> {
  if (!isApiError(error)) return {};
  return error.details.reduce<FieldErrors<F>>((acc, issue) => {
    const field = fields.find((candidate) => candidate === issue.field);
    return field && !acc[field] ? { ...acc, [field]: issue.message } : acc;
  }, {});
}

export function withoutField<F extends string>(errors: FieldErrors<F>, field: F): FieldErrors<F> {
  if (!errors[field]) return errors;
  return Object.fromEntries(Object.entries(errors).filter(([key]) => key !== field)) as FieldErrors<F>;
}
