import { describe, expect, it } from 'vitest';
import { ApiError } from '../../api/client';
import { apiFieldErrors, toRegisterInput, validateLogin, validateSignup, type SignupValues } from './authValidation';

const student: SignupValues = {
  role: 'student',
  fullName: 'Amir Zhanseitov',
  companyName: '',
  email: 'amir@example.com',
  password: 'supersecret',
};

describe('validateLogin', () => {
  it('requires a valid email and a password', () => {
    expect(validateLogin({ email: '', password: '' })).toEqual({
      email: 'Enter your email',
      password: 'Enter your password',
    });
    expect(validateLogin({ email: 'amir@', password: 'x' })).toEqual({ email: 'Enter a valid email address' });
    expect(validateLogin({ email: ' amir@example.com ', password: 'x' })).toEqual({});
  });
});

describe('validateSignup', () => {
  it('accepts a complete student sign-up without a company name', () => {
    expect(validateSignup(student)).toEqual({});
  });

  it('mirrors the API limits', () => {
    expect(validateSignup({ ...student, fullName: 'a'.repeat(121) }).fullName).toBe(
      'Full name must be at most 120 characters',
    );
    expect(validateSignup({ ...student, password: 'short' }).password).toBe('Password must be at least 8 characters');
    expect(validateSignup({ ...student, password: 'p'.repeat(129) }).password).toBe(
      'Password must be at most 128 characters',
    );
    expect(validateSignup({ ...student, email: `${'a'.repeat(250)}@x.io` }).email).toBe(
      'Email must be at most 254 characters',
    );
  });

  it('requires a company name for companies only', () => {
    expect(validateSignup({ ...student, role: 'company' }).companyName).toBe('Enter your company name');
    expect(validateSignup({ ...student, role: 'company', companyName: 'Stripe' })).toEqual({});
  });
});

describe('toRegisterInput', () => {
  it('trims values and only sends companyName for companies', () => {
    expect(toRegisterInput({ ...student, fullName: ' Amir ', email: ' amir@example.com ', companyName: 'Ignored' })).toEqual({
      fullName: 'Amir',
      email: 'amir@example.com',
      password: 'supersecret',
      role: 'student',
    });
    expect(toRegisterInput({ ...student, role: 'company', companyName: ' Stripe ' })).toMatchObject({
      role: 'company',
      companyName: 'Stripe',
    });
  });
});

describe('apiFieldErrors', () => {
  it('keeps the first message per known field', () => {
    const error = new ApiError(400, 'VALIDATION_ERROR', 'Invalid', [
      { field: 'email', message: 'Enter a valid email address' },
      { field: 'email', message: 'second' },
      { field: 'role', message: 'Choose student or company' },
    ]);
    expect(apiFieldErrors(error, ['email', 'password'])).toEqual({ email: 'Enter a valid email address' });
  });
});
