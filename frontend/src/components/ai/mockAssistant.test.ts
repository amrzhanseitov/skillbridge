import { describe, expect, it } from 'vitest';
import { draftProjectDescription, mockReply, suggestionsFor } from './mockAssistant';

describe('mockReply', () => {
  it('answers every suggestion with a matching rule, not the fallback', () => {
    for (const role of ['student', 'company'] as const) {
      const fallback = mockReply('zzz', { role, firstName: undefined });
      for (const question of suggestionsFor(role)) {
        expect(mockReply(question, { role, firstName: undefined })).not.toBe(fallback);
      }
    }
  });

  it('greets by first name and understands Russian keywords', () => {
    expect(mockReply('Привет', { role: 'student', firstName: 'Artyom' })).toContain('Artyom');
    expect(mockReply('как прокачать паспорт', { role: 'student', firstName: undefined })).toContain('Skill Passport');
  });

  it('falls back by role', () => {
    expect(mockReply('???', { role: 'company', firstName: undefined })).toContain('candidates');
  });
});

describe('draftProjectDescription', () => {
  it('uses the title, or a neutral topic when it is empty', () => {
    expect(draftProjectDescription('a landing page')).toContain('a landing page');
    expect(draftProjectDescription('  ')).toContain('this task');
  });
});
