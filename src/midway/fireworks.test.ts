import { describe, expect, it } from 'vitest';
import {
  BURSTS,
  COUNTDOWN,
  createCountdown,
  launchShow,
  secondsLeft,
  SPARK_LIFE,
  SPARKS,
  sparkGlow,
  updateCountdown,
  updateSparks,
} from './fireworks';
import { seededRandom } from './world';

const COLORS = ['red', 'gold'];

describe('fireworks countdown', () => {
  it('starts at 30 seconds', () => {
    expect(COUNTDOWN).toBe(30);
    expect(secondsLeft(createCountdown())).toBe(30);
  });

  it('counts down in whole seconds', () => {
    const countdown = createCountdown();
    updateCountdown(countdown, 0.5);
    expect(secondsLeft(countdown)).toBe(30);
    updateCountdown(countdown, 10);
    expect(secondsLeft(countdown)).toBe(20);
  });

  it('sets off the fireworks at zero and starts again from 30', () => {
    const countdown = createCountdown();
    let shows = 0;
    for (let s = 0; s < 29.9 * 20; s++) shows += updateCountdown(countdown, 0.05);
    expect(shows).toBe(0);
    expect(secondsLeft(countdown)).toBe(1);
    for (let s = 0; s < 4; s++) shows += updateCountdown(countdown, 0.05);
    expect(shows).toBe(1);
    expect(secondsLeft(countdown)).toBe(30);
  });

  it('goes off once every 30 seconds, over and over', () => {
    const countdown = createCountdown();
    let shows = 0;
    for (let s = 0; s < 95 * 20; s++) shows += updateCountdown(countdown, 0.05);
    expect(shows).toBe(3);
  });
});

describe('fireworks', () => {
  it('sends up a show of bursts in the sky', () => {
    const sparks = launchShow(COLORS, seededRandom(1));
    expect(sparks).toHaveLength(BURSTS * SPARKS);
    for (const spark of sparks) {
      expect(spark.x).toBeGreaterThan(0);
      expect(spark.x).toBeLessThan(1);
      expect(spark.y).toBeGreaterThan(0);
      expect(spark.y).toBeLessThan(1);
      expect(COLORS).toContain(spark.color);
    }
  });

  it('bursts outwards, then fades and burns out', () => {
    const sparks = launchShow(COLORS, seededRandom(2));
    const first = sparks[0];
    expect(sparkGlow(first)).toBe(1);
    updateSparks(sparks, 0.5);
    expect(Math.hypot(first.dx, first.dy)).toBeGreaterThan(0);
    expect(sparkGlow(first)).toBeLessThan(1);
    expect(sparkGlow(first)).toBeGreaterThan(0);
    for (let s = 0; s < 100; s++) updateSparks(sparks, 0.1);
    expect(sparks).toHaveLength(0);
  });

  it('lets the bursts go off one after another', () => {
    const sparks = launchShow(COLORS, seededRandom(3));
    updateSparks(sparks, SPARK_LIFE * 0.5);
    const glowing = new Set(sparks.filter((s) => sparkGlow(s) > 0).map((s) => `${s.x},${s.y}`));
    expect(glowing.size).toBeGreaterThan(0);
    expect(glowing.size).toBeLessThan(BURSTS);
  });
});
