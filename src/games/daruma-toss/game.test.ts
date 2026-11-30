import { describe, expect, it } from 'vitest';
import {
  FLIGHT_TIME,
  SHELF_BONUS,
  SHELVES,
  SNOWBALLS,
  THROWER,
  createState,
  darumaAt,
  isShelfCleared,
  knockDown,
  pointsFor,
  snowballPosition,
  step,
  throwSnowball,
  type DarumaKind,
} from './game';

function find(kind: DarumaKind) {
  const state = createState();
  return { state, daruma: state.darumas.find((d) => d.kind === kind)! };
}

describe('daruma toss', () => {
  it('starts with 10 snowballs, every daruma standing and no score', () => {
    const state = createState();
    expect(state.snowballs).toBe(SNOWBALLS);
    expect(SNOWBALLS).toBe(10);
    expect(state.score).toBe(0);
    expect(state.phase).toBe('playing');
    expect(state.darumas).toHaveLength(SHELVES.reduce((n, s) => n + s.darumas.length, 0));
    expect(state.darumas.every((d) => d.standing)).toBe(true);
  });

  it('puts the gold daruma on the top shelf', () => {
    const { daruma } = find('gold');
    expect(daruma.shelf).toBe(0);
    expect(daruma.radius).toBeLessThan(find('plain').daruma.radius);
  });

  it('scores 1 for a plain daruma, 3 for a Santa hat and 5 for gold', () => {
    expect(pointsFor('plain')).toBe(1);
    expect(pointsFor('hat')).toBe(3);
    expect(pointsFor('gold')).toBe(5);
  });

  it('uses one snowball per throw, and only one flies at a time', () => {
    const state = createState();
    expect(throwSnowball(state, 400, 100)).toBe(true);
    expect(state.snowballs).toBe(SNOWBALLS - 1);
    expect(throwSnowball(state, 400, 100)).toBe(false);
    expect(state.snowballs).toBe(SNOWBALLS - 1);
  });

  it('cannot throw once the snowballs run out', () => {
    const state = createState();
    state.snowballs = 0;
    expect(throwSnowball(state, 400, 100)).toBe(false);
    expect(state.snowball).toBeNull();
  });

  it('flies a snowball from the thrower to the aim point', () => {
    const state = createState();
    throwSnowball(state, 100, 50);
    expect(snowballPosition(state.snowball!)).toMatchObject({ x: THROWER.x, y: THROWER.y });
    state.snowball!.age = FLIGHT_TIME;
    const landed = snowballPosition(state.snowball!);
    expect(landed.x).toBeCloseTo(100);
    expect(landed.y).toBeCloseTo(50);
  });

  it('knocks off the daruma it lands on and scores it', () => {
    const { state, daruma } = find('hat');
    throwSnowball(state, daruma.x, daruma.y);
    step(state, FLIGHT_TIME / 2);
    expect(daruma.standing).toBe(true);
    step(state, FLIGHT_TIME / 2);
    expect(daruma.standing).toBe(false);
    expect(state.score).toBe(3);
    expect(state.snowball).toBeNull();
  });

  it('scores nothing for a miss', () => {
    const state = createState();
    throwSnowball(state, 10, 480);
    step(state, FLIGHT_TIME);
    expect(state.score).toBe(0);
    expect(state.darumas.every((d) => d.standing)).toBe(true);
  });

  it('only finds standing darumas under the aim point', () => {
    const { state, daruma } = find('plain');
    expect(darumaAt(state, daruma.x, daruma.y)).toBe(daruma);
    expect(darumaAt(state, daruma.x + daruma.radius + 1, daruma.y)).toBeUndefined();
    knockDown(state, daruma);
    expect(darumaAt(state, daruma.x, daruma.y)).toBeUndefined();
  });

  it('knocked-off darumas fall off the shelf', () => {
    const { state, daruma } = find('plain');
    const y = daruma.y;
    knockDown(state, daruma);
    step(state, 0.5);
    expect(daruma.y).toBeGreaterThan(y);
  });

  it('never scores the same daruma twice', () => {
    const { state, daruma } = find('plain');
    knockDown(state, daruma);
    expect(knockDown(state, daruma)).toBe(0);
    expect(state.score).toBe(1);
  });

  it('gives a +5 bonus for the last daruma on a shelf', () => {
    const state = createState();
    const top = state.darumas.filter((d) => d.shelf === 0);
    expect(top.map((d) => d.kind)).toEqual(['plain', 'gold', 'plain']);
    expect(knockDown(state, top[0])).toBe(1);
    expect(knockDown(state, top[1])).toBe(5);
    expect(isShelfCleared(state, 0)).toBe(false);
    expect(knockDown(state, top[2])).toBe(1 + SHELF_BONUS);
    expect(isShelfCleared(state, 0)).toBe(true);
    expect(state.score).toBe(1 + 5 + 1 + SHELF_BONUS);
  });

  it('ends the round when the snowballs run out and the last one has landed', () => {
    const state = createState();
    state.snowballs = 1;
    throwSnowball(state, 10, 480);
    step(state, FLIGHT_TIME / 2);
    expect(state.phase).toBe('playing');
    step(state, FLIGHT_TIME / 2);
    expect(state.phase).toBe('over');
  });

  it('ends the round early when every daruma is down', () => {
    const state = createState();
    for (const d of state.darumas.slice(1)) knockDown(state, d);
    const last = state.darumas[0];
    throwSnowball(state, last.x, last.y);
    step(state, FLIGHT_TIME);
    expect(state.phase).toBe('over');
    expect(state.snowballs).toBe(SNOWBALLS - 1);
  });

  it('cannot throw once the round is over', () => {
    const state = createState();
    state.phase = 'over';
    expect(throwSnowball(state, 400, 100)).toBe(false);
  });
});
