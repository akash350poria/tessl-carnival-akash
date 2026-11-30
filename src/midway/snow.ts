/**
 * Snow on the midway: flakes falling across the view, and snow that settles
 * on the ground and the roofs over time. Braziers melt the snow round them
 * and keep it from settling there. Plain functions with no canvas or DOM, so
 * Vitest can run them.
 */

import type { MidwayMap, Point } from './world';

/** How far, in tiles, a brazier's heat reaches. */
export const HEAT_RADIUS = 2.6;
/** Settling snow per second, as a share of a full covering. */
export const SNOW_RATE = 1 / 80;
/** Melting snow per second near a brazier, as a share of a full covering. */
export const MELT_RATE = 0.5;
/** Feet keep the paths trodden down, so snow on them never gets this deep. */
export const PATH_DEPTH = 0.55;
/** How much snow is already down when the midway opens. */
export const START_DEPTH = 0.3;

export interface Snowfield {
  width: number;
  height: number;
  /** How deep the snow is on each tile, from 0 (none) to 1 (a full covering). */
  depth: number[];
  /** The deepest the snow can get on each tile. */
  limit: number[];
  /** How far the snow has settled where nothing melts or treads it, from 0 to 1. */
  cover: number;
  heaters: Point[];
}

/** The centre of every brazier on the map, in tiles. */
export function heaters(map: MidwayMap): Point[] {
  return map.props
    .filter((prop) => prop.kind === 'brazier')
    .map((prop) => ({ x: prop.x + prop.w / 2, y: prop.y + prop.h / 2 }));
}

/** How warm a point is, from 1 beside a brazier to 0 beyond its reach. */
export function heatAt(sources: readonly Point[], x: number, y: number): number {
  let heat = 0;
  for (const source of sources) {
    const distance = Math.hypot(x - source.x, y - source.y);
    heat = Math.max(heat, 1 - distance / HEAT_RADIUS);
  }
  return Math.min(1, heat * 1.4);
}

export function createSnowfield(map: MidwayMap, start = START_DEPTH): Snowfield {
  const sources = heaters(map);
  const limit = map.ground.map((ground, i) => {
    const x = (i % map.width) + 0.5;
    const y = Math.floor(i / map.width) + 0.5;
    const deepest = ground === 'path' ? PATH_DEPTH : 1;
    return deepest * (1 - heatAt(sources, x, y));
  });
  return {
    width: map.width,
    height: map.height,
    // The same everywhere at first, so the braziers can be seen melting it.
    depth: limit.map(() => start),
    limit,
    cover: start,
    heaters: sources,
  };
}

/**
 * Lets the snow settle for `dt` seconds. It builds up until each tile is as
 * deep as it can get, and melts away where it is deeper than that.
 */
export function updateSnow(field: Snowfield, dt: number) {
  field.cover = Math.min(1, field.cover + SNOW_RATE * dt);
  for (let i = 0; i < field.depth.length; i++) {
    const target = Math.min(field.limit[i], field.cover);
    const depth = field.depth[i];
    field.depth[i] =
      depth < target
        ? Math.min(target, depth + SNOW_RATE * dt)
        : Math.max(target, depth - MELT_RATE * dt);
  }
}

/** How much snow sits on a roof centred at a tile position, from 0 to 1. */
export function roofSnow(field: Snowfield, x: number, y: number): number {
  return field.cover * (1 - heatAt(field.heaters, x, y));
}

export interface Flake {
  /** Across the view, from 0 to 1. */
  x: number;
  /** Down the view, from 0 to 1. */
  y: number;
  /** Share of the view's height it falls each second. */
  speed: number;
  size: number;
  /** Where in its sway the flake starts. */
  phase: number;
}

export function createFlakes(count: number, random: () => number): Flake[] {
  return Array.from({ length: count }, () => {
    const size = random() < 0.3 ? 2 : 1;
    return {
      x: random(),
      y: random(),
      speed: (0.05 + random() * 0.05) * (size === 2 ? 1.5 : 1),
      size,
      phase: random() * Math.PI * 2,
    };
  });
}

/** Lets the flakes fall for `dt` seconds, drifting with the breeze. Flakes that fall out of view start again at the top. */
export function updateFlakes(flakes: Flake[], dt: number, breeze = 0.01) {
  for (const flake of flakes) {
    flake.y += flake.speed * dt;
    flake.x += breeze * dt;
    if (flake.y >= 1) flake.y -= 1;
    flake.x = ((flake.x % 1) + 1) % 1;
  }
}
