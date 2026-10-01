import { describe, expect, it } from 'vitest';
import { ApiError } from '../../../api/client';
import { amirProfile } from '../profileFixtures';
import {
  normalizeUrlInput,
  serverFieldErrors,
  toFormValues,
  toUpdateInput,
  validateProfileForm,
  type ProfileFormValues,
} from './profileForm';
import { addSkills } from './skillList';

const base: ProfileFormValues = toFormValues(amirProfile);

describe('validateProfileForm', () => {
  it('accepts the seeded profile', () => {
    expect(validateProfileForm(base)).toEqual({});
  });

  it('requires a name and enforces text limits', () => {
    const errors = validateProfileForm({ ...base, fullName: '   ', headline: 'x'.repeat(121), about: 'y'.repeat(2001) });
    expect(errors.fullName).toBe('Enter your full name');
    expect(errors.headline).toBe('Headline must be at most 120 characters');
    expect(errors.about).toBe('About must be at most 2,000 characters');
  });

  it('checks study years and their order', () => {
    expect(validateProfileForm({ ...base, studyStartYear: '1949' }).studyStartYear).toBe(
      'Start year must be between 1950 and 2100',
    );
    expect(validateProfileForm({ ...base, studyEndYear: '27' }).studyEndYear).toBe('End year must be a 4-digit year');
    expect(validateProfileForm({ ...base, studyStartYear: '2027', studyEndYear: '2023' }).studyEndYear).toBe(
      "End year can't be before the start year",
    );
    expect(validateProfileForm({ ...base, studyStartYear: '', studyEndYear: '2027' })).toEqual({});
  });

  it('keeps GPA between 0 and 4 with at most two decimals', () => {
    expect(validateProfileForm({ ...base, gpa: '4.5' }).gpa).toBe('GPA must be between 0 and 4');
    expect(validateProfileForm({ ...base, gpa: 'abc' }).gpa).toBe('GPA must be a number, e.g. 3.7');
    expect(validateProfileForm({ ...base, gpa: '3.755' }).gpa).toBe('Use at most two decimals, e.g. 3.75');
    expect(validateProfileForm({ ...base, gpa: '3,75' }).gpa).toBeUndefined();
    expect(validateProfileForm({ ...base, gpa: '' }).gpa).toBeUndefined();
  });

  it('accepts empty or http(s) links only', () => {
    expect(validateProfileForm({ ...base, portfolioUrl: 'ftp://files.example.com' }).portfolioUrl).toBe(
      'Enter a full link starting with http:// or https://',
    );
    expect(validateProfileForm({ ...base, githubUrl: 'javascript:alert(1)' }).githubUrl).toBeDefined();
    expect(validateProfileForm({ ...base, githubUrl: `https://github.com/${'a'.repeat(300)}` }).githubUrl).toBe(
      'Links must be at most 300 characters',
    );
    expect(validateProfileForm({ ...base, portfolioUrl: 'https://amir.dev', githubUrl: '' })).toEqual({});
  });

  it('rejects duplicate or too many skills', () => {
    expect(validateProfileForm({ ...base, skills: ['React', 'react'] }).skills).toBe('Each skill can only be added once');
    const many = Array.from({ length: 21 }, (_, index) => `Skill ${index}`);
    expect(validateProfileForm({ ...base, skills: many }).skills).toBe('You can add up to 20 skills');
  });
});

describe('toUpdateInput', () => {
  it('trims text and parses numbers (blank → null)', () => {
    const input = toUpdateInput({
      ...base,
      fullName: '  Amir Z  ',
      studyStartYear: ' 2024 ',
      studyEndYear: '',
      gpa: '3,8',
      portfolioUrl: ' https://amir.dev ',
    });
    expect(input).toMatchObject({
      fullName: 'Amir Z',
      studyStartYear: 2024,
      studyEndYear: null,
      gpa: 3.8,
      portfolioUrl: 'https://amir.dev',
    });
    expect(toUpdateInput({ ...base, gpa: '' }).gpa).toBeNull();
  });
});

describe('normalizeUrlInput', () => {
  it('adds https:// to bare domains only', () => {
    expect(normalizeUrlInput('github.com/amir')).toBe('https://github.com/amir');
    expect(normalizeUrlInput(' amir.dev ')).toBe('https://amir.dev');
    expect(normalizeUrlInput('http://amir.dev')).toBe('http://amir.dev');
    expect(normalizeUrlInput('not a url')).toBe('not a url');
    expect(normalizeUrlInput('portfolio')).toBe('portfolio');
    expect(normalizeUrlInput('')).toBe('');
  });
});

describe('addSkills', () => {
  it('adds unique skills ignoring case and reports duplicates', () => {
    const result = addSkills(['Python'], 'python, Docker ,  React   Native');
    expect(result.skills).toEqual(['Python', 'Docker', 'React Native']);
    expect(result.notice).toBe('“python” is already on your list');
    expect(result.rest).toBe('');
  });

  it('keeps entries that cannot be added in the input', () => {
    const full = Array.from({ length: 20 }, (_, index) => `Skill ${index}`);
    expect(addSkills(full, 'Rust')).toEqual({ skills: full, rest: 'Rust', notice: 'You can add up to 20 skills' });
    const long = 'x'.repeat(41);
    expect(addSkills([], long)).toMatchObject({ skills: [], rest: long });
  });
});

describe('serverFieldErrors', () => {
  it('maps nested API fields onto form fields', () => {
    const error = new ApiError(400, 'VALIDATION_ERROR', 'Invalid', [
      { field: 'skills.2', message: 'Skill names must be at most 40 characters' },
      { field: 'githubUrl', message: 'Enter a valid http(s) URL' },
      { field: 'unknown', message: 'ignored' },
    ]);
    expect(serverFieldErrors(error)).toEqual({
      skills: 'Skill names must be at most 40 characters',
      githubUrl: 'Enter a valid http(s) URL',
    });
    expect(serverFieldErrors(new Error('boom'))).toEqual({});
  });
});
