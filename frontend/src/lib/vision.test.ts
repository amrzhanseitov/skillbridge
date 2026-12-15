import { afterEach, describe, expect, it } from 'vitest';
import { applyLowVision, readLowVision, saveLowVision } from './vision';

afterEach(() => {
  window.localStorage.clear();
  delete document.documentElement.dataset.vision;
});

describe('low-vision mode', () => {
  it('is off by default', () => {
    expect(readLowVision()).toBe(false);
    expect(document.documentElement.dataset.vision).toBeUndefined();
  });

  it('turns on, marks the root element and survives a reload', () => {
    saveLowVision(true);
    expect(document.documentElement.dataset.vision).toBe('low');
    delete document.documentElement.dataset.vision;
    applyLowVision(readLowVision());
    expect(document.documentElement.dataset.vision).toBe('low');
  });

  it('turns off and forgets the choice', () => {
    saveLowVision(true);
    saveLowVision(false);
    expect(document.documentElement.dataset.vision).toBeUndefined();
    expect(readLowVision()).toBe(false);
  });
});
