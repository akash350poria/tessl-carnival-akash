import { describe, expect, it } from 'vitest';
import {
  CATCH_RADIUS,
  GRAVITY,
  MAX_ANGLE,
  MAX_SPEED,
  MIN_SPEED,
  RINGS_PER_ROUND,
  THROWER,
  aimFromDrag,
  arcPoint,
  catches,
  createState,
  defaultAim,
  nudgeAim,
  pointsFor,
  step,
  throwRing,
  type OrnamentTossState,
  type Peg,
  type Tier,
} from './game';

function pegOf(state: OrnamentTossState, tier: Tier): Peg {
  return state.pegs.find((p) => p.tier === tier)!;
}

/** Puts a ring in the air just above `peg`, falling straight onto it. */
function dropOnto(state: OrnamentTossState, peg: Peg) {
  state.ring = { x: peg.x, y: peg.y - 5, vx: 0, vy: 100 };
}

describe('ornament toss', () => {
  it('starts with 8 rings, no score and every peg empty', () => {
    const state = createState();
    expect(state.ringsLeft).toBe(RINGS_PER_ROUND);
    expect(RINGS_PER_ROUND).toBe(8);
    expect(state.score).toBe(0);
    expect(state.phase).toBe('playing');
    expect(state.pegs.every((p) => !p.ringed)).toBe(true);
  });

  it('has one star at the very top, above every other peg', () => {
    const state = createState();
    const stars = state.pegs.filter((p) => p.tier === 'star');
    expect(stars).toHaveLength(1);
    expect(state.pegs.every((p) => p === stars[0] || p.y > stars[0].y)).toBe(true);
  });

  it('puts the low branches lowest and the top branches highest', () => {
    const state = createState();
    expect(pegOf(state, 'low').y).toBeGreaterThan(pegOf(state, 'middle').y);
    expect(pegOf(state, 'middle').y).toBeGreaterThan(pegOf(state, 'top').y);
  });

  it('scores 1, 3, 5 and 10 for low, middle, top and the star', () => {
    const state = createState();
    expect(pointsFor(pegOf(state, 'low'))).toBe(1);
    expect(pointsFor(pegOf(state, 'middle'))).toBe(3);
    expect(pointsFor(pegOf(state, 'top'))).toBe(5);
    expect(pointsFor(pegOf(state, 'star'))).toBe(10);
  });

  it('uses one ring per throw, and throws one at a time', () => {
    const state = createState();
    expect(throwRing(state, defaultAim())).toBe(true);
    expect(state.ringsLeft).toBe(RINGS_PER_ROUND - 1);
    expect(state.ring).not.toBeNull();
    expect(throwRing(state, defaultAim())).toBe(false);
    expect(state.ringsLeft).toBe(RINGS_PER_ROUND - 1);
  });

  it('cannot throw once the rings run out', () => {
    const state = createState();
    state.ringsLeft = 0;
    expect(throwRing(state, defaultAim())).toBe(false);
    expect(state.ring).toBeNull();
  });

  it('throws along an arc that gravity pulls back down', () => {
    const aim = { angle: 0, speed: 600 };
    expect(arcPoint(aim, 0)).toEqual({ x: THROWER.x, y: THROWER.y });
    const apexTime = aim.speed / GRAVITY;
    const apex = arcPoint(aim, apexTime);
    expect(apex.y).toBeCloseTo(THROWER.y - (aim.speed * aim.speed) / (2 * GRAVITY));
    expect(arcPoint(aim, apexTime * 2).y).toBeCloseTo(THROWER.y);
    expect(arcPoint({ angle: 30, speed: 600 }, 0.5).x).toBeGreaterThan(THROWER.x);
  });

  it('follows the same arc in play as arcPoint predicts', () => {
    const state = createState();
    state.pegs = [];
    const aim = { angle: 20, speed: 500 };
    throwRing(state, aim);
    step(state, 0.3);
    const expected = arcPoint(aim, 0.3);
    expect(state.ring!.x).toBeCloseTo(expected.x);
    expect(state.ring!.y).toBeCloseTo(expected.y);
  });

  it('hangs a falling ring on a peg as an ornament and scores it', () => {
    const state = createState();
    const peg = pegOf(state, 'top');
    dropOnto(state, peg);
    step(state, 0.05);
    expect(peg.ringed).toBe(true);
    expect(state.ring).toBeNull();
    expect(state.score).toBe(5);
  });

  it('scores 10 for a ring on the star', () => {
    const state = createState();
    dropOnto(state, pegOf(state, 'star'));
    step(state, 0.05);
    expect(state.score).toBe(10);
  });

  it('only catches a ring that is falling, not one still rising', () => {
    const peg: Peg = { x: 400, y: 200, tier: 'low', ringed: false };
    expect(catches(peg, { x: 400, y: 200, vx: 0, vy: 50 })).toBe(true);
    expect(catches(peg, { x: 400, y: 200, vx: 0, vy: -50 })).toBe(false);
    expect(catches(peg, { x: 400 + CATCH_RADIUS + 1, y: 200, vx: 0, vy: 50 })).toBe(false);
  });

  it('lets a ring pass a peg that already holds one', () => {
    const state = createState();
    const peg = pegOf(state, 'middle');
    peg.ringed = true;
    dropOnto(state, peg);
    step(state, 0.05);
    expect(state.score).toBe(0);
    expect(state.ring).not.toBeNull();
  });

  it('drops a missed ring into the snow', () => {
    const state = createState();
    state.pegs = [];
    throwRing(state, { angle: 10, speed: MIN_SPEED });
    for (let i = 0; i < 100 && state.ring; i++) step(state, 0.05);
    expect(state.ring).toBeNull();
    expect(state.inSnow).toHaveLength(1);
    expect(state.score).toBe(0);
  });

  it('ends the round when the last ring lands', () => {
    const state = createState();
    state.ringsLeft = 1;
    throwRing(state, defaultAim());
    step(state, 0);
    expect(state.phase).toBe('playing');
    for (let i = 0; i < 100 && state.ring; i++) step(state, 0.05);
    expect(state.phase).toBe('over');
    expect(throwRing(state, defaultAim())).toBe(false);
  });

  it('aims a drag back like a slingshot, the opposite way to the pull', () => {
    const aim = aimFromDrag({ x: 400, y: 300 }, { x: 400, y: 400 })!;
    expect(aim.angle).toBeCloseTo(0);
    expect(aim.speed).toBeGreaterThan(MIN_SPEED);
    expect(aimFromDrag({ x: 400, y: 300 }, { x: 350, y: 400 })!.angle).toBeGreaterThan(0);
  });

  it('ignores a tiny drag and keeps a long one in range', () => {
    expect(aimFromDrag({ x: 400, y: 300 }, { x: 402, y: 303 })).toBeNull();
    const aim = aimFromDrag({ x: 400, y: 0 }, { x: 0, y: 500 })!;
    expect(aim.speed).toBe(MAX_SPEED);
    expect(aim.angle).toBeLessThanOrEqual(MAX_ANGLE);
  });

  it('keeps arrow-key aiming in range', () => {
    expect(nudgeAim({ angle: MAX_ANGLE, speed: MAX_SPEED }, 5, 50)).toEqual({
      angle: MAX_ANGLE,
      speed: MAX_SPEED,
    });
    expect(nudgeAim({ angle: -MAX_ANGLE, speed: MIN_SPEED }, -5, -50)).toEqual({
      angle: -MAX_ANGLE,
      speed: MIN_SPEED,
    });
  });

  it('can reach the star with a straight throw at full power', () => {
    const state = createState();
    state.pegs = [pegOf(state, 'star')];
    let best = 0;
    for (let speed = MIN_SPEED; speed <= MAX_SPEED && best === 0; speed += 2) {
      const trial = createState();
      trial.pegs = [{ ...state.pegs[0] }];
      throwRing(trial, { angle: 0, speed });
      for (let i = 0; i < 100 && trial.ring; i++) step(trial, 0.05);
      best = trial.score;
    }
    expect(best).toBe(10);
  });
});
