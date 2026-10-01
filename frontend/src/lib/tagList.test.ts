import { describe, expect, it } from 'vitest';
import { addUniqueItem, normalizeEntry } from './tagList';

const LIMITS = { max: 3, maxLength: 10 };

describe('addUniqueItem', () => {
  it('normalises and appends without mutating the input', () => {
    const items = ['React'];
    const result = addUniqueItem(items, '  Vue   JS ', LIMITS);
    expect(result).toEqual({ ok: true, items: ['React', 'Vue JS'] });
    expect(items).toEqual(['React']);
    expect(normalizeEntry('  a  b ')).toBe('a b');
  });

  it('reports empty, too long, duplicate (case-insensitive) and limit', () => {
    expect(addUniqueItem([], '   ', LIMITS)).toEqual({ ok: false, reason: 'empty' });
    expect(addUniqueItem([], 'x'.repeat(11), LIMITS)).toEqual({ ok: false, reason: 'too-long' });
    expect(addUniqueItem(['React'], 'react', LIMITS)).toEqual({ ok: false, reason: 'duplicate', existing: 'React' });
    expect(addUniqueItem(['a', 'b', 'c'], 'd', LIMITS)).toEqual({ ok: false, reason: 'limit' });
  });
});
