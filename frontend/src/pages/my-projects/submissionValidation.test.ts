import { describe, expect, it } from 'vitest';
import { isHttpUrl } from '../../lib/url';
import { hasErrors, validateLinkUrl, validateNotes, validateSubmission } from './submissionValidation';

describe('submission validation', () => {
  it('accepts http(s) links and rejects everything else', () => {
    expect(isHttpUrl('https://github.com/amir/repo')).toBe(true);
    expect(isHttpUrl('http://localhost:3000/demo')).toBe(true);
    expect(isHttpUrl('javascript:alert(1)')).toBe(false);
    expect(isHttpUrl('ftp://files.example.com')).toBe(false);
    expect(isHttpUrl('github.com/amir')).toBe(false);
    expect(isHttpUrl('')).toBe(false);
  });

  it('requires a link of at most 500 characters', () => {
    expect(validateLinkUrl('   ')).toBe('Add a link to your work.');
    expect(validateLinkUrl(`https://example.com/${'a'.repeat(480)}`)).toBeUndefined();
    expect(validateLinkUrl(`https://example.com/${'a'.repeat(481)}`)).toBe('Keep the link under 500 characters.');
    expect(validateLinkUrl(' https://www.figma.com/file/abc ')).toBeUndefined();
  });

  it('limits trimmed notes to 2000 characters', () => {
    expect(validateNotes('')).toBeUndefined();
    expect(validateNotes(` ${'n'.repeat(2000)} `)).toBeUndefined();
    expect(validateNotes('n'.repeat(2001))).toBe('Notes can be up to 2000 characters.');
  });

  it('combines field errors', () => {
    const errors = validateSubmission({ linkUrl: 'nope', notes: 'n'.repeat(2001) });
    expect(Object.keys(errors).sort()).toEqual(['linkUrl', 'notes']);
    expect(hasErrors(errors)).toBe(true);
    expect(hasErrors(validateSubmission({ linkUrl: 'https://drive.google.com/x', notes: '' }))).toBe(false);
  });
});
