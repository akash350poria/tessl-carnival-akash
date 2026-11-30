import { describe, expect, it } from 'vitest';
import {
  FISH,
  FISH_COUNT,
  MOVE_WEAR,
  POI_RADIUS,
  POI_SPEED,
  ROUND_SECONDS,
  STILL_WEAR,
  TUB,
  createState,
  dip,
  goldfishScoop,
  isOverPoi,
  lift,
  movePoiTo,
  paperWear,
  pickKind,
  seededRandom,
  spawnFish,
  step,
  swim,
  type Fish,
  type FishKind,
} from './game';

const fishAt = (kind: FishKind, x: number, y: number, heading = 0): Fish => ({
  kind,
  x,
  y,
  heading,
  turnIn: 10,
});

/** A state whose tub holds only the given fish. */
const stateWith = (...fish: Fish[]) => {
  const state = createState(seededRandom(1));
  state.fish = fish;
  return state;
};

describe('goldfish scoop', () => {
  it('registers as goldfish-scoop', () => {
    expect(goldfishScoop.id).toBe('goldfish-scoop');
  });

  it('starts with a full tub, fresh paper, no score and the poi out of the water', () => {
    const state = createState(seededRandom(1));
    expect(state.fish).toHaveLength(FISH_COUNT);
    expect(state.paper).toBe(1);
    expect(state.score).toBe(0);
    expect(state.dipped).toBe(false);
    expect(state.bowl).toEqual([]);
    expect(state.phase).toBe('playing');
  });

  it('is repeatable for the same seed', () => {
    expect(createState(seededRandom(7)).fish).toEqual(createState(seededRandom(7)).fish);
  });

  it('picks 5% gold, 20% candy cane and 75% orange fish', () => {
    expect(pickKind(0)).toBe('gold');
    expect(pickKind(0.049)).toBe('gold');
    expect(pickKind(0.05)).toBe('candy');
    expect(pickKind(0.249)).toBe('candy');
    expect(pickKind(0.25)).toBe('orange');
    expect(pickKind(0.999)).toBe('orange');
  });

  it('spawns fish inside the tub', () => {
    const random = seededRandom(3);
    for (let i = 0; i < 50; i++) {
      const fish = spawnFish(random);
      expect(fish.x).toBeGreaterThan(TUB.x);
      expect(fish.x).toBeLessThan(TUB.x + TUB.w);
      expect(fish.y).toBeGreaterThan(TUB.y);
      expect(fish.y).toBeLessThan(TUB.y + TUB.h);
    }
  });

  it('swims a fish along its heading at its kind’s speed', () => {
    const fish = fishAt('orange', 300, 300, 0);
    swim(fish, 0.5, () => 0.5);
    expect(fish.x).toBeCloseTo(300 + FISH.orange.speed * 0.5);
    expect(fish.y).toBeCloseTo(300);
  });

  it('turns a fish back off the tub wall', () => {
    const fish = fishAt('gold', TUB.x + TUB.w - 13, 300, 0);
    swim(fish, 0.5, () => 0.5);
    expect(fish.x).toBeLessThanOrEqual(TUB.x + TUB.w);
    expect(Math.cos(fish.heading)).toBeLessThan(0);
  });

  it('keeps every fish in the tub over a long swim', () => {
    const state = createState(seededRandom(5));
    for (let i = 0; i < 2000; i++) {
      for (const fish of state.fish) swim(fish, 0.05, state.random);
    }
    for (const fish of state.fish) {
      expect(fish.x).toBeGreaterThanOrEqual(TUB.x);
      expect(fish.x).toBeLessThanOrEqual(TUB.x + TUB.w);
      expect(fish.y).toBeGreaterThanOrEqual(TUB.y);
      expect(fish.y).toBeLessThanOrEqual(TUB.y + TUB.h);
    }
  });

  it('catches every fish over the poi when it lifts, and scores 1, 3 and 10', () => {
    const state = stateWith(
      fishAt('orange', 300, 300),
      fishAt('candy', 310, 290),
      fishAt('gold', 290, 310),
      fishAt('orange', 300 + POI_RADIUS + 20, 300),
    );
    movePoiTo(state, 300, 300);
    dip(state);
    const caught = lift(state);
    expect(caught.map((f) => f.kind)).toEqual(['orange', 'candy', 'gold']);
    expect(state.score).toBe(14);
    expect(state.bowl).toEqual(['orange', 'candy', 'gold']);
    expect(state.dipped).toBe(false);
  });

  it('puts a new fish in the tub for every one caught', () => {
    const state = stateWith(fishAt('orange', 300, 300), fishAt('orange', 100, 400));
    movePoiTo(state, 300, 300);
    dip(state);
    lift(state);
    expect(state.fish).toHaveLength(2);
    expect(state.fish[1]).toEqual(fishAt('orange', 100, 400));
  });

  it('catches nothing unless the poi was dipped first', () => {
    const state = stateWith(fishAt('gold', 300, 300));
    movePoiTo(state, 300, 300);
    expect(lift(state)).toEqual([]);
    expect(state.score).toBe(0);
  });

  it('only catches a fish within the poi', () => {
    const state = stateWith(fishAt('orange', 300 + POI_RADIUS, 300));
    movePoiTo(state, 300, 300);
    expect(isOverPoi(state, state.fish[0])).toBe(true);
    state.fish[0].x += 1;
    expect(isOverPoi(state, state.fish[0])).toBe(false);
  });

  it('keeps the poi over the tub', () => {
    const state = createState(seededRandom(1));
    movePoiTo(state, -100, 10_000);
    expect(state.poiX).toBe(TUB.x);
    expect(state.poiY).toBe(TUB.y + TUB.h);
  });

  it('moves the poi with the arrow keys', () => {
    const state = stateWith();
    const x = state.poiX;
    state.poiDirX = 1;
    step(state, 0.1);
    expect(state.poiX).toBeCloseTo(x + POI_SPEED * 0.1);
  });

  it('wears the paper only while it is in the water', () => {
    const state = stateWith();
    step(state, 1);
    expect(state.paper).toBe(1);
    dip(state);
    step(state, 1);
    expect(state.paper).toBeCloseTo(1 - STILL_WEAR);
  });

  it('wears the paper faster while it moves', () => {
    expect(paperWear(1, 0)).toBe(STILL_WEAR);
    expect(paperWear(1, 100)).toBeCloseTo(STILL_WEAR + 100 * MOVE_WEAR);

    const still = stateWith();
    const moving = stateWith();
    dip(still);
    dip(moving);
    step(still, 0.1);
    movePoiTo(moving, moving.poiX + 100, moving.poiY);
    step(moving, 0.1);
    expect(moving.paper).toBeLessThan(still.paper);
  });

  it('ends the round when the paper tears, and catches nothing after', () => {
    const state = stateWith(fishAt('gold', 300, 300));
    movePoiTo(state, 300, 300);
    dip(state);
    state.paper = 0.01;
    step(state, 1);
    expect(state.paper).toBe(0);
    expect(state.phase).toBe('over');
    expect(lift(state)).toEqual([]);
    expect(state.score).toBe(0);
  });

  it(`ends the round after ${ROUND_SECONDS} seconds`, () => {
    const state = stateWith();
    step(state, ROUND_SECONDS - 0.1);
    expect(state.phase).toBe('playing');
    step(state, 0.2);
    expect(state.phase).toBe('over');
  });

  it('ignores the player once the round is over', () => {
    const state = stateWith(fishAt('orange', 300, 300));
    state.phase = 'over';
    expect(dip(state)).toBe(false);
    const x = state.poiX;
    movePoiTo(state, x + 50, state.poiY);
    expect(state.poiX).toBe(x);
  });
});
