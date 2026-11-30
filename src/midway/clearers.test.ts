import { describe, expect, it } from 'vitest';
import {
  createPlough,
  createShovellers,
  GIVE_WAY_SECONDS,
  inTheWay,
  MAX_SHOVELLERS,
  ploughRoute,
  stepClearer,
  updatePlough,
  updateShoveller,
  type Clearer,
} from './clearers';
import { createSnowfield, PATH_DEPTH, updateSnow, type Puff } from './snow';
import { createWalker, isBlocked, layoutMidway, seededRandom, type Point } from './world';

const map = layoutMidway(['water-cannon', 'goldfish-scoop', 'a', 'b', 'c']);
const tileAt = (p: Point) => ({ x: Math.floor(p.x), y: Math.floor(p.y) });
const onPath = (p: Point) => {
  const t = tileAt(p);
  return map.ground[t.y * map.width + t.x] === 'path';
};

describe('the snowplough', () => {
  it('drives a loop on open path tiles', () => {
    const route = ploughRoute(map);
    expect(route.length).toBeGreaterThan(8);
    for (const corner of route) {
      expect(onPath(corner)).toBe(true);
      expect(isBlocked(map, Math.floor(corner.x), Math.floor(corner.y))).toBe(false);
    }
  });

  it('never drives onto a blocked tile, and clears a strip of snow as it goes', () => {
    const field = createSnowfield(map, 1);
    const plough = createPlough(map);
    const puffs: Puff[] = [];
    const random = seededRandom(4);
    const visited = new Set<number>();
    for (let s = 0; s < 120 * 20; s++) {
      updatePlough(map, plough, field, puffs, 0.05, random);
      const t = tileAt(plough);
      expect(isBlocked(map, t.x, t.y)).toBe(false);
      visited.add(t.y * map.width + t.x);
    }
    // All round the avenue and both cross paths.
    const [avenue, far, near] = map.paths;
    for (const [x, y] of [
      [avenue.x, avenue.y + 3],
      [avenue.x + 1, avenue.y + 3],
      [far.x, far.y],
      [far.x + far.w - 1, far.y + 1],
      [near.x, near.y],
      [near.x + near.w - 1, near.y + 1],
    ])
      expect(visited.has(y * map.width + x)).toBe(true);
    const cleared = [...visited].filter((i) => field.depth[i] < PATH_DEPTH);
    expect(cleared.length).toBeGreaterThan(visited.size / 2);
    expect(puffs.length).toBeGreaterThan(0);
  });
});

describe('shovellers', () => {
  it('are only a handful', () => {
    expect(createShovellers(map, 10, Math.random)).toHaveLength(MAX_SHOVELLERS);
  });

  it('dig the snow off the paths, and it builds up again afterwards', () => {
    const field = createSnowfield(map, 1);
    const random = seededRandom(7);
    const shovellers = createShovellers(map, 3, random);
    const puffs: Puff[] = [];
    let threw = 0;
    const dug = new Set<number>();
    for (let s = 0; s < 60 * 20; s++) {
      for (const shoveller of shovellers) {
        const before = puffs.length;
        updateShoveller(map, shoveller, field, puffs, 0.05, random);
        if (puffs.length > before) {
          threw++;
          const t = tileAt(shoveller);
          dug.add(t.y * map.width + t.x);
        }
        const t = tileAt(shoveller);
        expect(isBlocked(map, t.x, t.y)).toBe(false);
      }
      updateSnow(field, 0.05);
    }
    expect(threw).toBeGreaterThan(3);
    for (const i of dug) expect(map.ground[i]).toBe('path');
    // Leave them be and the snow comes back.
    for (let s = 0; s < 60 * 10; s++) updateSnow(field, 0.1);
    for (const i of dug) expect(field.depth[i]).toBeCloseTo(PATH_DEPTH);
  });

  it('never walk onto blocked tiles or through booths', () => {
    const field = createSnowfield(map, 1);
    const random = seededRandom(11);
    const shovellers = createShovellers(map, 3, random);
    const puffs: Puff[] = [];
    for (let s = 0; s < 300 * 20; s++) {
      for (const shoveller of shovellers) {
        updateShoveller(map, shoveller, field, puffs, 0.05, random, map.spawn);
        const t = tileAt(shoveller);
        expect(isBlocked(map, t.x, t.y)).toBe(false);
      }
      updateSnow(field, 0.05);
    }
  });
});

describe('giving way', () => {
  const clearer = (): Clearer => ({
    ...createWalker({ x: 11.5, y: 15.5 }),
    waited: 0,
    goal: { x: 11.5, y: 10.5 },
    path: [14.5, 13.5, 12.5, 11.5, 10.5].map((y) => ({ x: 11.5, y })),
  });

  it('sees someone just ahead, but not behind or far off', () => {
    const c = clearer();
    expect(inTheWay(c, { x: 11.5, y: 14.9 })).toBe(true);
    expect(inTheWay(c, { x: 11.5, y: 16 })).toBe(false);
    expect(inTheWay(c, { x: 11.5, y: 13 })).toBe(false);
  });

  it('stops for the player, then goes round them', () => {
    const c = clearer();
    const player = { x: 11.5, y: 14.9 };
    stepClearer(map, c, 0.1, 1.3, player);
    expect(c.y).toBe(15.5);
    expect(c.walking).toBe(false);
    for (let s = 0; s < GIVE_WAY_SECONDS * 10 + 1; s++) stepClearer(map, c, 0.1, 1.3, player);
    // The new way doesn't pass through the player's tile.
    expect(c.path.some((p) => Math.floor(p.x) === 11 && Math.floor(p.y) === 14)).toBe(false);
    let arrived = false;
    for (let s = 0; s < 200 && !arrived; s++) arrived = stepClearer(map, c, 0.1, 1.3, player);
    expect(arrived).toBe(true);
    expect(c).toMatchObject({ x: 11.5, y: 10.5 });
  });
});
