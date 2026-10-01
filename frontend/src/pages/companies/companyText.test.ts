import { describe, expect, it } from 'vitest';
import {
  memberSinceLabel,
  ratingCaption,
  TEAM_SIZE_OPTIONS,
  teamSizeLabel,
  websiteLabel,
} from './companyText';

describe('company page text', () => {
  it('shows the host of an http(s) website and nothing for other links', () => {
    expect(websiteLabel('https://www.stripe.com/jobs')).toBe('stripe.com');
    expect(websiteLabel('http://acme.example.com')).toBe('acme.example.com');
    expect(websiteLabel('')).toBeNull();
    expect(websiteLabel('javascript:alert(1)')).toBeNull();
    expect(websiteLabel('stripe.com')).toBeNull();
  });

  it('labels team sizes with en dashes and thousands separators', () => {
    expect(teamSizeLabel('')).toBeNull();
    expect(teamSizeLabel('1-10')).toBe('1–10 employees');
    expect(teamSizeLabel('201-1000')).toBe('201–1,000 employees');
    expect(teamSizeLabel('1000+')).toBe('1,000+ employees');
  });

  it('offers every team size in the edit form, "Not specified" first', () => {
    expect(TEAM_SIZE_OPTIONS.map((option) => option.value)).toEqual(['', '1-10', '11-50', '51-200', '201-1000', '1000+']);
    expect(TEAM_SIZE_OPTIONS[0]?.label).toBe('Not specified');
    expect(TEAM_SIZE_OPTIONS[5]?.label).toBe('1,000+ employees');
  });

  it('formats the join date and the average rating given', () => {
    expect(memberSinceLabel('2025-03-04T09:00:00.000Z')).toBe('On SkillBridge since Mar 2025');
    expect(memberSinceLabel('not a date')).toBeNull();
    expect(ratingCaption(4.8)).toBe('★ 4.8 average rating given');
    expect(ratingCaption(5)).toBe('★ 5.0 average rating given');
    expect(ratingCaption(null)).toBeUndefined();
  });
});
