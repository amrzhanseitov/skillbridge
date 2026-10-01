import { describe, expect, it } from 'vitest';
import { availabilityText, hasAvailability, projectsText, relationChips, verifiedAsEvidence } from './talentText';

const TODAY = '2026-09-26';

describe('availabilityText', () => {
  it('says when and how much, never an always-on dot', () => {
    expect(availabilityText({ weeklyHours: 10, availableFrom: null }, TODAY)).toBe('Available now · 10 h/week');
    expect(availabilityText({ weeklyHours: null, availableFrom: '2026-10-15' }, TODAY)).toBe('From Oct 15');
    expect(availabilityText({ weeklyHours: 20, availableFrom: '2026-09-01' }, TODAY)).toBe('Available now · 20 h/week');
    expect(availabilityText({ weeklyHours: null, availableFrom: null }, TODAY)).toBe('Available now');
    expect(hasAvailability({ weeklyHours: null, availableFrom: null })).toBe(false);
    expect(hasAvailability({ weeklyHours: 5, availableFrom: null })).toBe(true);
  });
});

describe('relationChips', () => {
  const application = { id: 'a1', projectId: 'p1', projectTitle: 'UI Redesign', status: 'completed' as const, rating: 4.9 };
  const invitation = { id: 'i1', projectId: 'p2', projectTitle: 'Growth audit', status: 'pending' as const };

  it('shows the application first, then an invitation to another project', () => {
    const chips = relationChips({ application, invitation });
    expect(chips.map((chip) => [chip.text, chip.suffix])).toEqual([['Completed UI Redesign', '★4.9'], ['Invited · pending', undefined]]);
    expect(chips.map((chip) => chip.tone)).toEqual(['success', 'info']);
    expect(chips[1]?.title).toBe('Invited · pending: Growth audit');
  });

  it('skips an invitation to the same project and covers every status', () => {
    expect(relationChips({ application, invitation: { ...invitation, projectId: 'p1' } })).toHaveLength(1);
    expect(relationChips({ application: null, invitation: null })).toEqual([]);
    const texts = (['in_progress', 'submitted', 'declined', 'applied'] as const).map(
      (status) => relationChips({ application: { ...application, status, rating: null }, invitation: null })[0]?.text,
    );
    expect(texts).toEqual(['Working on UI Redesign', 'Submitted UI Redesign', 'Declined for UI Redesign', 'Applied to UI Redesign']);
    const expired = relationChips({ application: null, invitation: { ...invitation, status: 'expired' } });
    expect(expired[0]).toMatchObject({ text: 'Invitation expired', tone: 'warning' });
  });
});

describe('card helpers', () => {
  it('turns passport skills into verified evidence and counts projects', () => {
    expect(verifiedAsEvidence([{ name: 'React', projectCount: 2, matchPercent: 75 }])).toEqual([
      { skill: 'React', level: 'verified', projectCount: 2, averageRating: null },
    ]);
    expect(projectsText(1)).toBe('1 verified project');
    expect(projectsText(3)).toBe('3 verified projects');
  });
});
