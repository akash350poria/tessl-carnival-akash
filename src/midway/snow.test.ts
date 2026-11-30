import { describe, expect, it } from 'vitest';
import {
  BASE_FLAKES,
  BLIZZARD_GAP,
  BLIZZARD_SECONDS,
  blizzardStrength,
  clearSnow,
  createFlakes,
  createSnowfield,
  createWeather,
  flakeCount,
  grassBeside,
  gust,
  GUST_STRENGTH,
  heatAt,
  HEAT_RADIUS,
  heaters,
  MAX_FLAKES,
  MAX_PUFFS,
  PATH_DEPTH,
  PUFF_FLIGHT,
  PUFF_LIFE,
  roofSnow,
  snowRate,
  START_DEPTH,
  throwSnow,
  updateFlakes,
  updatePuffs,
  updateSnow,
  updateWeather,
  type Puff,
  type Snowfield,
  type Weather,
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

describe('clearing snow', () => {
  const map = layoutMidway(['water-cannon']);
  const x = map.avenueX;
  const y = map.height - 6;

  it('clears the tile under a shovel to nothing, and leaves the next tile alone', () => {
    const field = createSnowfield(map);
    settle(field, 60);
    const before = depthAt(field, x, y);
    expect(clearSnow(field, { x: x + 0.5, y: y + 0.5 }, 0.6)).toBeCloseTo(before);
    expect(depthAt(field, x, y)).toBe(0);
    expect(depthAt(field, x, y - 1)).toBeCloseTo(before);
    expect(depthAt(field, x + 1, y)).toBeCloseTo(before);
  });

  it('clears a strip as the plough moves along', () => {
    const field = createSnowfield(map);
    settle(field, 60);
    for (let step = 0; step <= 30; step++) clearSnow(field, { x: x + 0.5, y: y - step / 10 }, 0.75);
    for (const row of [y, y - 1, y - 2, y - 3]) expect(depthAt(field, x, row)).toBe(0);
    expect(depthAt(field, x - 1, y)).toBeGreaterThan(0);
  });

  it('lets cleared snow build up again', () => {
    const field = createSnowfield(map);
    settle(field, 60);
    clearSnow(field, { x: x + 0.5, y: y + 0.5 }, 0.6);
    settle(field, 5);
    const refilling = depthAt(field, x, y);
    expect(refilling).toBeGreaterThan(0);
    expect(refilling).toBeLessThan(PATH_DEPTH);
    settle(field, 60);
    expect(depthAt(field, x, y)).toBeCloseTo(PATH_DEPTH);
  });

  it('builds up faster in a blizzard', () => {
    const calm = createSnowfield(map);
    const blizzard = createSnowfield(map);
    for (let s = 0; s < 50; s++) {
      updateSnow(calm, 0.1, snowRate(0));
      updateSnow(blizzard, 0.1, snowRate(1));
    }
    expect(blizzard.cover).toBeGreaterThan(calm.cover);
  });

  it('only ever clears tiles on the map', () => {
    const field = createSnowfield(map);
    expect(() => clearSnow(field, { x: 0, y: 0 }, 2)).not.toThrow();
    expect(field.depth.length).toBe(map.width * map.height);
  });

  it('finds open grass beside the path to throw snow on', () => {
    const grass = grassBeside(map, { x: x + 0.5, y: y + 0.5 });
    expect(grass).toBeDefined();
    const i = Math.floor(grass!.y) * map.width + Math.floor(grass!.x);
    expect(map.ground[i]).toBe('grass');
    expect(map.blocked[i]).toBe(false);
  });
});

describe('thrown snow', () => {
  it('flies to where it was thrown, lands, and goes', () => {
    const puffs: Puff[] = [];
    throwSnow(puffs, { x: 5, y: 5 }, { x: 7, y: 5 }, () => 0.5, 1);
    for (let s = 0; s < PUFF_FLIGHT * 20; s++) updatePuffs(puffs, 0.05);
    expect(puffs[0].z).toBe(0);
    expect(puffs[0].x).toBeCloseTo(7, 0);
    expect(puffs[0].y).toBeCloseTo(5, 0);
    for (let s = 0; s < PUFF_LIFE * 20; s++) updatePuffs(puffs, 0.05);
    expect(puffs).toHaveLength(0);
  });

  it('never has more than MAX_PUFFS in the air', () => {
    const puffs: Puff[] = [];
    for (let i = 0; i < 100; i++) throwSnow(puffs, { x: 5, y: 5 }, { x: 6, y: 6 }, Math.random);
    expect(puffs).toHaveLength(MAX_PUFFS);
  });
});

describe('weather', () => {
  const run = (weather: Weather, seconds: number, random = () => 0.5) => {
    for (let s = 0; s < seconds * 10; s++) updateWeather(weather, 0.1, random);
  };

  it('starts calm, with the first blizzard within 40 seconds', () => {
    const weather = createWeather(() => 0.99);
    expect(blizzardStrength(weather)).toBe(0);
    run(weather, 40);
    expect(weather.blizzard).toBeDefined();
  });

  it('blows a blizzard for about 15 seconds, building up and easing off', () => {
    const weather: Weather = { calm: 0.05 };
    run(weather, 0.1);
    expect(blizzardStrength(weather)).toBeLessThan(0.1);
    run(weather, BLIZZARD_SECONDS / 2);
    expect(blizzardStrength(weather)).toBe(1);
    run(weather, BLIZZARD_SECONDS / 2 - 0.5);
    expect(blizzardStrength(weather)).toBeGreaterThan(0);
    expect(blizzardStrength(weather)).toBeLessThan(1);
    run(weather, 1);
    expect(weather.blizzard).toBeUndefined();
    expect(blizzardStrength(weather)).toBe(0);
  });

  it('waits a calm spell between blizzards', () => {
    const weather: Weather = { calm: 0, blizzard: BLIZZARD_SECONDS - 0.05 };
    run(weather, 0.1, () => 0);
    expect(weather.blizzard).toBeUndefined();
    expect(weather.calm).toBeCloseTo(BLIZZARD_GAP.min);
    run(weather, BLIZZARD_GAP.min - 1);
    expect(weather.blizzard).toBeUndefined();
    run(weather, 2);
    expect(weather.blizzard).toBeDefined();
  });

  it('gusts now and then, never past GUST_STRENGTH', () => {
    const gusts = Array.from({ length: 3000 }, (_, i) => gust(i / 10));
    expect(gusts.every((g) => g >= 0 && g <= GUST_STRENGTH)).toBe(true);
    expect(gusts.filter((g) => g === 0).length).toBeGreaterThan(gusts.length / 2);
    expect(Math.max(...gusts)).toBeGreaterThan(GUST_STRENGTH / 2);
  });
});

describe('snowflakes', () => {
  it('fall harder in a blizzard, up to the cap', () => {
    expect(flakeCount(0)).toBe(BASE_FLAKES);
    expect(flakeCount(1)).toBe(MAX_FLAKES);
    expect(flakeCount(5)).toBe(MAX_FLAKES);
    expect(flakeCount(0.5)).toBeGreaterThan(BASE_FLAKES);
  });

  it('never makes more than MAX_FLAKES', () => {
    expect(createFlakes(MAX_FLAKES * 2, seededRandom(1))).toHaveLength(MAX_FLAKES);
  });

  it('come in sizes up to 3, and the bigger ones fall faster', () => {
    const flakes = createFlakes(MAX_FLAKES, seededRandom(2));
    expect(new Set(flakes.map((f) => f.size))).toEqual(new Set([1, 2, 3]));
    const slowestBig = Math.min(...flakes.filter((f) => f.size === 3).map((f) => f.speed));
    expect(slowestBig).toBeGreaterThan(0.07);
  });

  it('blow sideways in a gust, and fall faster with a quicker pace', () => {
    const still = createFlakes(1, () => 0.25);
    const blown = createFlakes(1, () => 0.25);
    updateFlakes(still, 0.5);
    updateFlakes(blown, 0.5, GUST_STRENGTH, 1.6);
    expect(blown[0].x).toBeGreaterThan(still[0].x);
    expect(blown[0].y).toBeGreaterThan(still[0].y);
  });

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
