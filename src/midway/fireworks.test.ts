import { describe, expect, it } from 'vitest';
import {
  addSparks,
  burstShell,
  COUNTDOWN,
  CRACKLE_AT,
  createCountdown,
  createFireworks,
  FINALE_SHELLS,
  launchShow,
  MAX_SPARKS,
  planShow,
  RISE,
  secondsLeft,
  SHELL_KINDS,
  shellHeight,
  showLength,
  sparkColor,
  sparkGlow,
  treeShape,
  updateCountdown,
  updateFireworks,
  updateSparks,
  WAVE_SHELLS,
  WAVES,
  type FireworkColors,
  type Shell,
  type ShellKind,
} from './fireworks';
import { seededRandom } from './world';

const COLORS: FireworkColors = {
  festival: ['red', 'gold', 'green', 'pink', 'cyan'],
  willow: 'willow-gold',
  tree: 'tree-green',
  star: 'star-gold',
  crackle: 'white',
};

function shell(kind: ShellKind): Shell {
  return { kind, x: 0.5, y: 0.4, age: RISE, color: 'red' };
}

/** Runs a whole show through, `dt` at a time, calling `each` after every step. */
function runShow(seed: number, each: (fireworks: ReturnType<typeof createFireworks>) => void) {
  const fireworks = createFireworks();
  const random = seededRandom(seed);
  launchShow(fireworks, COLORS, random);
  for (let s = 0; s < 12 * 20; s++) {
    updateFireworks(fireworks, 0.05, COLORS, random);
    each(fireworks);
  }
  return fireworks;
}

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

describe('the show', () => {
  it('mixes every kind of shell, willow, ring and Christmas tree included', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const kinds = new Set(planShow(seededRandom(seed)).map((p) => p.kind));
      expect(kinds.size).toBeGreaterThanOrEqual(5);
      for (const kind of SHELL_KINDS) expect(kinds).toContain(kind);
    }
  });

  it('goes up in waves, then a bigger finale volley at the end', () => {
    const plan = planShow(seededRandom(4));
    expect(plan).toHaveLength(WAVES * WAVE_SHELLS + FINALE_SHELLS);
    const finale = plan.slice(-FINALE_SHELLS);
    const waves = plan.slice(0, -FINALE_SHELLS);
    expect(FINALE_SHELLS).toBeGreaterThan(WAVE_SHELLS);
    const lastWave = Math.max(...waves.map((p) => p.at));
    for (const p of finale) expect(p.at).toBeGreaterThan(lastWave);
    const starts = new Set(waves.map((p, i) => (i % WAVE_SHELLS === 0 ? p.at : undefined)));
    starts.delete(undefined);
    expect(starts.size).toBe(WAVES);
  });

  it('runs for about 6 to 8 seconds', () => {
    const length = showLength(planShow(seededRandom(5)));
    expect(length).toBeGreaterThanOrEqual(6);
    expect(length).toBeLessThanOrEqual(8);
  });

  it('puts every shell in the sky', () => {
    for (const p of planShow(seededRandom(6))) {
      expect(p.x).toBeGreaterThan(0);
      expect(p.x).toBeLessThan(1);
      expect(p.y).toBeGreaterThan(0);
      expect(p.y).toBeLessThan(1);
    }
  });

  it('climbs each shell from the bottom of the sky before it bursts', () => {
    const fireworks = createFireworks();
    launchShow(fireworks, COLORS, seededRandom(7));
    const first = fireworks.shells[0];
    expect(shellHeight(first)).toBe(1);
    updateFireworks(fireworks, RISE / 2, COLORS, seededRandom(8));
    const halfway = shellHeight(first)!;
    expect(halfway).toBeLessThan(1);
    expect(halfway).toBeGreaterThan(first.y);
    expect(fireworks.sparks).toHaveLength(0);
    updateFireworks(fireworks, RISE / 2, COLORS, seededRandom(8));
    expect(fireworks.shells).not.toContain(first);
    expect(fireworks.sparks.length).toBeGreaterThan(0);
  });

  it('never has more than MAX_SPARKS sparks alive', () => {
    let most = 0;
    runShow(9, (fireworks) => (most = Math.max(most, fireworks.sparks.length)));
    expect(most).toBeGreaterThan(0);
    expect(most).toBeLessThanOrEqual(MAX_SPARKS);
  });

  it('caps the sparks even when shows pile up', () => {
    const fireworks = createFireworks();
    const random = seededRandom(10);
    for (let s = 0; s < 5; s++) launchShow(fireworks, COLORS, random);
    for (let s = 0; s < 10 * 20; s++) {
      updateFireworks(fireworks, 0.05, COLORS, random);
      expect(fireworks.sparks.length).toBeLessThanOrEqual(MAX_SPARKS);
    }
  });

  it('adds only as many sparks as fit under the cap', () => {
    const sparks = burstShell(shell('peony'), COLORS, seededRandom(11));
    const full = Array.from({ length: MAX_SPARKS - 3 }, () => sparks[0]);
    expect(addSparks(full, sparks)).toBe(3);
    expect(full).toHaveLength(MAX_SPARKS);
    expect(addSparks(full, sparks)).toBe(0);
    expect(full).toHaveLength(MAX_SPARKS);
  });

  it('is over, sky clear, a few seconds after the finale', () => {
    const fireworks = runShow(12, () => {});
    expect(fireworks.shells).toHaveLength(0);
    expect(fireworks.sparks).toHaveLength(0);
  });
});

describe('shells', () => {
  it('bursts a peony into a round ball of one colour', () => {
    const sparks = burstShell(shell('peony'), COLORS, seededRandom(13));
    expect(new Set(sparks.map((s) => s.color))).toEqual(new Set(['red']));
    const speeds = sparks.map((s) => Math.hypot(s.vx, s.vy));
    expect(Math.min(...speeds)).toBeGreaterThan(Math.max(...speeds) * 0.6);
  });

  it('gives kiku sparks longer trails than a peony', () => {
    const kiku = burstShell(shell('kiku'), COLORS, seededRandom(14));
    const peony = burstShell(shell('peony'), COLORS, seededRandom(14));
    expect(kiku[0].trail).toBeGreaterThan(peony[0].trail);
  });

  it('lets willow sparks droop and hang longer than any other', () => {
    const willow = burstShell(shell('willow'), COLORS, seededRandom(15));
    expect(new Set(willow.map((s) => s.color))).toEqual(new Set([COLORS.willow]));
    for (const kind of SHELL_KINDS) {
      if (kind === 'willow') continue;
      expect(willow[0].life).toBeGreaterThan(
        burstShell(shell(kind), COLORS, seededRandom(15))[0].life,
      );
    }
    const top = willow.reduce((a, b) => (a.vy < b.vy ? a : b));
    const start = top.vy;
    updateSparks(willow, 2);
    expect(top.vy).toBeGreaterThan(0);
    expect(top.vy).toBeGreaterThan(start);
  });

  it('throws a ring out flat: wider than it is tall', () => {
    const ring = burstShell(shell('ring'), COLORS, seededRandom(16));
    const xs = ring.map((s) => s.vx);
    const ys = ring.map((s) => s.vy);
    const width = Math.max(...xs) - Math.min(...xs);
    const height = Math.max(...ys) - Math.min(...ys);
    expect(width).toBeGreaterThan(height * 1.5);
  });

  it('ends a crackle in small white flickers', () => {
    const [spark] = burstShell(shell('crackle'), COLORS, seededRandom(17));
    expect(sparkColor(spark)).toBe('red');
    expect(sparkGlow(spark)).toBe(1);
    updateSparks([spark], spark.life * CRACKLE_AT);
    const glows: number[] = [];
    for (let s = 0; s < 20; s++) {
      updateSparks([spark], 0.02);
      glows.push(sparkGlow(spark));
    }
    expect(sparkColor(spark)).toBe(COLORS.crackle);
    expect(glows.some((g) => g === 0)).toBe(true);
    expect(glows.some((g) => g > 0)).toBe(true);
  });

  it('draws a green Christmas tree with a gold star on top', () => {
    const sparks = burstShell(shell('tree'), COLORS, seededRandom(18));
    const { tree, star } = treeShape();
    const greens = sparks.filter((s) => s.color === COLORS.tree);
    const golds = sparks.filter((s) => s.color === COLORS.star);
    expect(greens).toHaveLength(tree.length);
    expect(golds).toHaveLength(star.length);
    // The star is above every part of the tree.
    const treeTop = Math.min(...tree.map(([, y]) => y));
    for (const [, y] of star) expect(y).toBeLessThan(treeTop);
    // The tree widens towards its base.
    const widthNear = (y0: number) =>
      Math.max(...tree.filter(([, y]) => Math.abs(y - y0) < 0.02).map(([x]) => Math.abs(x)));
    expect(widthNear(0.1)).toBeGreaterThan(widthNear(-0.1));
  });

  it('settles the tree sparks into its shape', () => {
    const sparks = burstShell(shell('tree'), COLORS, seededRandom(19));
    const { tree } = treeShape();
    for (let s = 0; s < 30; s++) updateSparks(sparks, 0.05);
    for (let i = 0; i < tree.length; i++) {
      expect(sparks[i].dx).toBeCloseTo(tree[i][0], 1);
      expect(sparks[i].dy).toBeCloseTo(tree[i][1], 1);
    }
  });

  it('fades and burns out', () => {
    const sparks = burstShell(shell('peony'), COLORS, seededRandom(20));
    const first = sparks[0];
    expect(sparkGlow(first)).toBe(1);
    updateSparks(sparks, 0.5);
    expect(Math.hypot(first.dx, first.dy)).toBeGreaterThan(0);
    expect(sparkGlow(first)).toBeLessThan(1);
    expect(sparkGlow(first)).toBeGreaterThan(0);
    for (let s = 0; s < 100; s++) updateSparks(sparks, 0.1);
    expect(sparks).toHaveLength(0);
  });
});
