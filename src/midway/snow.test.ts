import { describe, expect, it } from 'vitest';
import {
  createFlakes,
  createSnowfield,
  heatAt,
  HEAT_RADIUS,
  heaters,
  PATH_DEPTH,
  roofSnow,
  START_DEPTH,
  updateFlakes,
  updateSnow,
  type Snowfield,
} from './snow';
import { layoutMidway, seededRandom, type MidwayMap } from './world';

const depthAt = (field: Snowfield, x: number, y: number) => field.depth[y * field.width + x];

/** A grass tile well away from every brazier. */
function coldGrass(map: MidwayMap, field: Snowfield) {
  for (let i = 0; i < map.ground.length; i++) {
    const x = i % map.width;
    const y = Math.floor(i / map.width);
    if (map.ground[i] === 'grass' && heatAt(field.heaters, x + 0.5, y + 0.5) === 0) return { x, y };
  }
  throw new Error('no cold grass');
}

function settle(field: Snowfield, seconds: number) {
  for (let s = 0; s < seconds * 10; s++) updateSnow(field, 0.1);
}

describe('snow', () => {
  const map = layoutMidway(['water-cannon']);

  it('puts braziers round the midway', () => {
    expect(heaters(map).length).toBeGreaterThanOrEqual(4);
  });

  it('starts with a light covering everywhere', () => {
    const field = createSnowfield(map);
    expect(field.depth.every((d) => d === START_DEPTH)).toBe(true);
  });

  it('builds up gradually, to a full covering on open grass', () => {
    const field = createSnowfield(map);
    const tile = coldGrass(map, field);
    settle(field, 10);
    const after10 = depthAt(field, tile.x, tile.y);
    expect(after10).toBeGreaterThan(START_DEPTH);
    expect(after10).toBeLessThan(1);
    settle(field, 120);
    expect(depthAt(field, tile.x, tile.y)).toBe(1);
  });

  it('never piles up deep on the trodden paths', () => {
    const field = createSnowfield(map);
    settle(field, 120);
    const x = map.avenueX;
    const y = map.height - 6;
    expect(heatAt(field.heaters, x + 0.5, y + 0.5)).toBe(0);
    expect(depthAt(field, x, y)).toBeCloseTo(PATH_DEPTH);
  });

  it('melts the snow beside a brazier and keeps it clear', () => {
    const field = createSnowfield(map);
    const [brazier] = field.heaters;
    const x = Math.floor(brazier.x) + 1;
    const y = Math.floor(brazier.y);
    settle(field, 2);
    expect(depthAt(field, x, y)).toBeLessThan(START_DEPTH / 2);
    settle(field, 120);
    expect(depthAt(field, x, y)).toBeLessThan(0.2);
  });

  it('feels no heat beyond a brazier’s reach', () => {
    const sources = [{ x: 5, y: 5 }];
    expect(heatAt(sources, 5, 5)).toBe(1);
    expect(heatAt(sources, 5 + HEAT_RADIUS + 0.1, 5)).toBe(0);
    expect(heatAt(sources, 6, 5)).toBeGreaterThan(heatAt(sources, 7, 5));
  });

  it('settles on roofs, except near a brazier', () => {
    const field = createSnowfield(map);
    settle(field, 120);
    const [brazier] = field.heaters;
    expect(roofSnow(field, brazier.x, brazier.y)).toBe(0);
    expect(roofSnow(field, brazier.x + HEAT_RADIUS + 1, brazier.y)).toBe(1);
  });
});

describe('snowflakes', () => {
  it('fall and come round again at the top', () => {
    const flakes = createFlakes(50, seededRandom(3));
    const before = flakes.map((f) => f.y);
    updateFlakes(flakes, 0.5);
    flakes.forEach((f, i) => {
      expect(f.x).toBeGreaterThanOrEqual(0);
      expect(f.x).toBeLessThan(1);
      expect(f.y).toBeGreaterThanOrEqual(0);
      expect(f.y).toBeLessThan(1);
      if (before[i] + f.speed * 0.5 < 1) expect(f.y).toBeGreaterThan(before[i]);
    });
  });
});
