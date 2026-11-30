import { describe, expect, it } from 'vitest';
import { isChristmasString, lanternFlicker } from './lanterns';

describe('lanternFlicker', () => {
  it('flickers gently round a steady glow', () => {
    const glows = Array.from({ length: 200 }, (_, i) => lanternFlicker(i * 0.05, 1, false));
    expect(Math.min(...glows)).toBeGreaterThanOrEqual(0.9);
    expect(Math.max(...glows)).toBeLessThanOrEqual(1.1);
    expect(new Set(glows.map((g) => g.toFixed(3))).size).toBeGreaterThan(10);
  });

  it('keeps neighbouring lanterns out of step', () => {
    expect(lanternFlicker(2, 0, false)).not.toBe(lanternFlicker(2, 3, false));
  });

  it('holds every lantern steady with reduced motion', () => {
    for (let i = 0; i < 50; i++) expect(lanternFlicker(i * 0.37, i, true)).toBe(1);
  });
});

describe('isChristmasString', () => {
  it('makes a few strings, not all, red and green', () => {
    const strings = Array.from({ length: 12 }, (_, n) => isChristmasString(n));
    expect(strings.filter(Boolean).length).toBe(4);
  });
});
