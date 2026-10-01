import { describe, expect, it } from 'vitest';
import {
  addDaysIso,
  addListItem,
  addListItems,
  firstInvalidField,
  formatStipendDigits,
  initialProjectForm,
  isProjectFormDirty,
  isValidIsoDate,
  minDeadline,
  removeListItem,
  serverProjectErrors,
  SKILL_RULES,
  DELIVERABLE_RULES,
  stipendDigits,
  toCreateProjectInput,
  validateProjectForm,
  type ProjectFormValues,
} from './projectForm';

const TODAY = '2026-09-24';

function validValues(overrides: Partial<ProjectFormValues> = {}): ProjectFormValues {
  return {
    ...initialProjectForm(TODAY),
    title: 'Design a pricing page',
    description: 'Audit our current pricing page and propose a new layout.',
    skills: ['Figma'],
    deliverables: ['Figma file with the new layout'],
    stipend: '1200',
    ...overrides,
  };
}

describe('dates', () => {
  it('adds days across month and year boundaries', () => {
    expect(addDaysIso('2026-09-24', 30)).toBe('2026-10-24');
    expect(addDaysIso('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDaysIso('2028-02-28', 1)).toBe('2028-02-29');
  });

  it('validates real calendar dates only', () => {
    expect(isValidIsoDate('2026-11-15')).toBe(true);
    expect(isValidIsoDate('2026-02-30')).toBe(false);
    expect(isValidIsoDate('15/11/2026')).toBe(false);
  });

  it('defaults to 4 weeks, remote, paid and a deadline 30 days out; min deadline is tomorrow', () => {
    const initial = initialProjectForm(TODAY);
    expect(initial).toMatchObject({ durationWeeks: 4, workFormat: 'remote', isPaid: true, deadline: '2026-10-24' });
    expect(initial.skills).toEqual([]);
    expect(initial.deliverables).toEqual([]);
    expect(minDeadline(TODAY)).toBe('2026-09-25');
  });
});

describe('addListItem', () => {
  it('trims, collapses whitespace and appends without mutating the input', () => {
    const skills = ['Figma'] as const;
    const result = addListItem(skills, '  Design   Tokens ', SKILL_RULES);
    expect(result).toEqual({ ok: true, items: ['Figma', 'Design Tokens'] });
    expect(skills).toEqual(['Figma']);
  });

  it('ignores empty input', () => {
    const skills = ['Figma'];
    const result = addListItem(skills, '   ', SKILL_RULES);
    expect(result.ok && result.items).toBe(skills);
  });

  it('rejects case-insensitive duplicates', () => {
    expect(addListItem(['Figma'], 'figma', SKILL_RULES)).toEqual({
      ok: false,
      reason: 'duplicate',
      message: '“Figma” is already on the list',
    });
  });

  it('enforces the maximum count and length', () => {
    const ten = Array.from({ length: 10 }, (_, i) => `Skill ${i}`);
    expect(addListItem(ten, 'One more', SKILL_RULES)).toEqual({ ok: false, reason: 'limit', message: 'You can add up to 10 skills' });
    expect(addListItem([], 'x'.repeat(41), SKILL_RULES)).toEqual({
      ok: false,
      reason: 'too-long',
      message: 'Each skill can be up to 40 characters',
    });
    expect(addListItem([], 'x'.repeat(201), DELIVERABLE_RULES).ok).toBe(false);
    expect(addListItem([], 'x'.repeat(200), DELIVERABLE_RULES).ok).toBe(true);
  });

  it('adds pasted comma-separated parts and removes by index', () => {
    expect(addListItems(['React'], ['TypeScript', ' react ', '', 'Node.js'], SKILL_RULES)).toEqual([
      'React',
      'TypeScript',
      'Node.js',
    ]);
    expect(removeListItem(['a', 'b', 'c'], 1)).toEqual(['a', 'c']);
  });
});

describe('stipend input', () => {
  it('keeps up to 6 digits without leading zeros and formats with separators', () => {
    expect(stipendDigits('$1,200')).toBe('1200');
    expect(stipendDigits('0050')).toBe('50');
    expect(stipendDigits('1234567')).toBe('123456');
    expect(formatStipendDigits('1200')).toBe('1,200');
    expect(formatStipendDigits('')).toBe('');
  });
});

describe('validateProjectForm', () => {
  it('accepts a complete form', () => {
    expect(validateProjectForm(validValues(), TODAY)).toEqual({});
  });

  it('reports every missing required field', () => {
    const errors = validateProjectForm({ ...initialProjectForm(TODAY), deadline: '' }, TODAY);
    expect(Object.keys(errors).sort()).toEqual(['deadline', 'deliverables', 'description', 'skills', 'stipend', 'title']);
    expect(errors.title).toBe('Enter a project title');
    expect(errors.skills).toBe('Add at least one required skill');
    expect(errors.deliverables).toBe('Add at least one expected deliverable');
  });

  it('checks title and description lengths against the contract', () => {
    expect(validateProjectForm(validValues({ title: 'Abcd' }), TODAY).title).toBe('The title must be at least 5 characters');
    expect(validateProjectForm(validValues({ title: 'x'.repeat(141) }), TODAY).title).toBe('The title can be up to 140 characters');
    expect(validateProjectForm(validValues({ title: '  Abcde  ' }), TODAY).title).toBeUndefined();
    expect(validateProjectForm(validValues({ description: 'Too short' }), TODAY).description).toBe(
      'Describe the task in at least 20 characters',
    );
    expect(validateProjectForm(validValues({ description: 'x'.repeat(5001) }), TODAY).description).toBe(
      'The description can be up to 5,000 characters',
    );
    expect(validateProjectForm(validValues({ category: 'x'.repeat(61) }), TODAY).category).toBeDefined();
  });

  it('requires a future deadline', () => {
    expect(validateProjectForm(validValues({ deadline: TODAY }), TODAY).deadline).toBe('The deadline must be after today');
    expect(validateProjectForm(validValues({ deadline: '2026-09-20' }), TODAY).deadline).toBeDefined();
    expect(validateProjectForm(validValues({ deadline: '2026-02-30' }), TODAY).deadline).toBe('Enter a valid date');
    expect(validateProjectForm(validValues({ deadline: '2026-09-25' }), TODAY).deadline).toBeUndefined();
  });

  it('checks duration weeks 1–52', () => {
    expect(validateProjectForm(validValues({ durationWeeks: 0 }), TODAY).durationWeeks).toBeDefined();
    expect(validateProjectForm(validValues({ durationWeeks: 53 }), TODAY).durationWeeks).toBeDefined();
    expect(validateProjectForm(validValues({ durationWeeks: 52 }), TODAY).durationWeeks).toBeUndefined();
  });

  it('requires a stipend between $1 and $100,000 only when paid', () => {
    expect(validateProjectForm(validValues({ stipend: '' }), TODAY).stipend).toBe('Enter the stipend amount');
    expect(validateProjectForm(validValues({ stipend: '100001' }), TODAY).stipend).toBe(
      'The stipend must be between $1 and $100,000',
    );
    expect(validateProjectForm(validValues({ stipend: '100000' }), TODAY).stipend).toBeUndefined();
    expect(validateProjectForm(validValues({ isPaid: false, stipend: '' }), TODAY).stipend).toBeUndefined();
  });

  it('limits the location for on-site and hybrid work only', () => {
    const long = 'x'.repeat(81);
    expect(validateProjectForm(validValues({ workFormat: 'hybrid', location: long }), TODAY).location).toBeDefined();
    expect(validateProjectForm(validValues({ workFormat: 'remote', location: long }), TODAY).location).toBeUndefined();
  });

  it('finds the first invalid field in visual order', () => {
    expect(firstInvalidField({ deliverables: 'x', description: 'y' })).toBe('description');
    expect(firstInvalidField({})).toBeUndefined();
  });
});

describe('toCreateProjectInput', () => {
  it('trims text, drops the location for remote work and the stipend for unpaid work', () => {
    expect(
      toCreateProjectInput(validValues({ title: '  Design a pricing page ', location: 'Berlin', isPaid: false })),
    ).toEqual({
      title: 'Design a pricing page',
      category: '',
      description: 'Audit our current pricing page and propose a new layout.',
      skills: ['Figma'],
      deliverables: ['Figma file with the new layout'],
      durationWeeks: 4,
      deadline: '2026-10-24',
      workFormat: 'remote',
      location: '',
      isPaid: false,
      stipendUsd: null,
    });
    expect(toCreateProjectInput(validValues({ workFormat: 'onsite', location: ' Berlin ' }))).toMatchObject({
      location: 'Berlin',
      isPaid: true,
      stipendUsd: 1200,
    });
  });
});

describe('serverProjectErrors / isProjectFormDirty', () => {
  it('maps nested and renamed server fields', () => {
    expect(
      serverProjectErrors([
        { field: 'skills.2', message: 'Too long' },
        { field: 'skills.3', message: 'Ignored second message' },
        { field: 'stipendUsd', message: 'Stipend is required' },
        { field: 'unknown', message: 'Nope' },
      ]),
    ).toEqual({ skills: 'Too long', stipend: 'Stipend is required' });
  });

  it('detects changes from the initial values', () => {
    const initial = initialProjectForm(TODAY);
    expect(isProjectFormDirty(initial, initialProjectForm(TODAY))).toBe(false);
    expect(isProjectFormDirty({ ...initial, title: 'x' }, initial)).toBe(true);
  });
});
