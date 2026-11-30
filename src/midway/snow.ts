/**
 * Snow on the midway: flakes falling across the view, gusts and the odd
 * blizzard, and snow that settles on the ground and the roofs over time.
 * Braziers melt the snow round them and keep it from settling there, and the
 * snow clearers dig it off the paths and throw it onto the grass. Plain
 * functions with no canvas or DOM, so Vitest can run them.
 */

import type { MidwayMap, Point } from './world';

/** How far, in tiles, a brazier's heat reaches. */
export const HEAT_RADIUS = 2.6;
/** Settling snow per second, as a share of a full covering. */
export const SNOW_RATE = 1 / 45;
/** Melting snow per second near a brazier, as a share of a full covering. */
export const MELT_RATE = 0.5;
/** Feet keep the paths trodden down, so snow on them never gets this deep. */
export const PATH_DEPTH = 0.8;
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
 * Lets the snow settle for `dt` seconds, `rate` times as fast as usual (see
 * snowRate). It builds up until each tile is as deep as it can get, and melts
 * away where it is deeper than that. Cleared tiles fill in again the same way.
 */
export function updateSnow(field: Snowfield, dt: number, rate = 1) {
  const fall = SNOW_RATE * rate * dt;
  field.cover = Math.min(1, field.cover + fall);
  for (let i = 0; i < field.depth.length; i++) {
    const target = Math.min(field.limit[i], field.cover);
    const depth = field.depth[i];
    field.depth[i] =
      depth < target ? Math.min(target, depth + fall) : Math.max(target, depth - MELT_RATE * dt);
  }
}

/**
 * Clears the snow off every tile whose centre is within `radius` of a point,
 * as a shovel or a plough does. Returns how much snow it moved, in tiles' worth
 * of full covering.
 */
export function clearSnow(field: Snowfield, point: Point, radius: number): number {
  let moved = 0;
  const top = Math.max(0, Math.floor(point.y - radius));
  const bottom = Math.min(field.height - 1, Math.floor(point.y + radius));
  const left = Math.max(0, Math.floor(point.x - radius));
  const right = Math.min(field.width - 1, Math.floor(point.x + radius));
  for (let y = top; y <= bottom; y++) {
    for (let x = left; x <= right; x++) {
      if (Math.hypot(x + 0.5 - point.x, y + 0.5 - point.y) > radius) continue;
      const i = y * field.width + x;
      moved += field.depth[i];
      field.depth[i] = 0;
    }
  }
  return moved;
}

/**
 * The centre of the open grass tile nearest a point, within `reach` tiles, for
 * snow thrown off the path to land on. Undefined when there is none.
 */
export function grassBeside(map: MidwayMap, point: Point, reach = 3): Point | undefined {
  let best: Point | undefined;
  let bestDistance = Infinity;
  const px = Math.floor(point.x);
  const py = Math.floor(point.y);
  for (let y = py - reach; y <= py + reach; y++) {
    for (let x = px - reach; x <= px + reach; x++) {
      if (x < 0 || y < 0 || x >= map.width || y >= map.height) continue;
      const i = y * map.width + x;
      if (map.ground[i] !== 'grass' || map.blocked[i]) continue;
      const distance = Math.hypot(x + 0.5 - point.x, y + 0.5 - point.y);
      if (distance < bestDistance) {
        best = { x: x + 0.5, y: y + 0.5 };
        bestDistance = distance;
      }
    }
  }
  return best;
}

// ── Weather: the odd blizzard, and gusts ─────────────────────────────────

/** How long a blizzard lasts, in seconds, including building up and easing off. */
export const BLIZZARD_SECONDS = 15;
/** How long a blizzard takes to build up, and to ease off again, in seconds. */
export const BLIZZARD_EASE = 3;
/** The shortest and longest calm between blizzards, in seconds. */
export const BLIZZARD_GAP = { min: 60, max: 100 } as const;
/** How many times as fast snow settles at the height of a blizzard. */
export const BLIZZARD_SNOW = 3;

export interface Weather {
  /** Seconds until the next blizzard, while it is calm. */
  calm: number;
  /** Seconds into the blizzard blowing now, or undefined between blizzards. */
  blizzard?: number;
}

/** The first blizzard comes sooner than the rest, so people see one. */
export function createWeather(random: () => number): Weather {
  return { calm: 20 + random() * 20 };
}

/** Moves the weather on `dt` seconds: calms count down to a blizzard, and blizzards blow out. */
export function updateWeather(weather: Weather, dt: number, random: () => number) {
  if (weather.blizzard === undefined) {
    weather.calm -= dt;
    if (weather.calm <= 0) weather.blizzard = -weather.calm;
    return;
  }
  weather.blizzard += dt;
  if (weather.blizzard >= BLIZZARD_SECONDS) {
    weather.blizzard = undefined;
    weather.calm = BLIZZARD_GAP.min + random() * (BLIZZARD_GAP.max - BLIZZARD_GAP.min);
  }
}

/** How hard the blizzard blows, from 0 between blizzards to 1 at its height. */
export function blizzardStrength(weather: Weather): number {
  const age = weather.blizzard;
  if (age === undefined) return 0;
  return Math.max(0, Math.min(1, age / BLIZZARD_EASE, (BLIZZARD_SECONDS - age) / BLIZZARD_EASE));
}

/** How many times as fast as usual snow settles, for a blizzard's strength. */
export function snowRate(strength: number): number {
  return 1 + (BLIZZARD_SNOW - 1) * strength;
}

/** The strongest a gust blows the flakes sideways, as a share of the view's width per second. */
export const GUST_STRENGTH = 0.18;

/**
 * How hard a gust is blowing at time `t`, in seconds, as a share of the view's
 * width per second. Mostly still, with a gust every so often, building and
 * dying away over a few seconds.
 */
export function gust(t: number): number {
  const swell = Math.sin(t * 0.23) * Math.sin(t * 0.61 + 1.7);
  return swell > 0.5 ? GUST_STRENGTH * ((swell - 0.5) / 0.5) : 0;
}

/** How much snow sits on a roof centred at a tile position, from 0 to 1. */
export function roofSnow(field: Snowfield, x: number, y: number): number {
  return field.cover * (1 - heatAt(field.heaters, x, y));
}

/** The most flakes ever in the air, so a blizzard stays fast on a slow laptop. */
export const MAX_FLAKES = 480;
/** How many flakes fall between blizzards. */
export const BASE_FLAKES = 260;

/** How many flakes are falling, for a blizzard's strength. Never more than MAX_FLAKES. */
export function flakeCount(strength: number): number {
  const share = Math.max(0, Math.min(1, strength));
  return Math.round(BASE_FLAKES + (MAX_FLAKES - BASE_FLAKES) * share);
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

/** Makes up to MAX_FLAKES flakes, from size 1 to 3; the bigger ones fall faster. */
export function createFlakes(count: number, random: () => number): Flake[] {
  return Array.from({ length: Math.min(count, MAX_FLAKES) }, () => {
    const roll = random();
    const size = roll < 0.1 ? 3 : roll < 0.4 ? 2 : 1;
    return {
      x: random(),
      y: random(),
      speed: (0.07 + random() * 0.06) * (1 + (size - 1) * 0.4),
      size,
      phase: random() * Math.PI * 2,
    };
  });
}

/**
 * Lets the flakes fall for `dt` seconds, `pace` times as fast as usual,
 * drifting with the breeze. Flakes that fall out of view start again at the top.
 */
export function updateFlakes(flakes: Flake[], dt: number, breeze = 0.01, pace = 1) {
  for (const flake of flakes) {
    flake.y += flake.speed * pace * dt;
    flake.x += breeze * dt;
    if (flake.y >= 1) flake.y -= 1;
    flake.x = ((flake.x % 1) + 1) % 1;
  }
}

// ── Thrown snow ──────────────────────────────────────────────────────────

/** A small puff of snow thrown off a shovel or a plough's blade. */
export interface Puff {
  /** Where it is, in tiles. */
  x: number;
  y: number;
  /** How high it is, in pixels. */
  z: number;
  /** How fast it flies, in tiles (and pixels for vz) per second. */
  vx: number;
  vy: number;
  vz: number;
  /** Seconds since it was thrown. */
  age: number;
}

/** The most puffs in the air at once. */
export const MAX_PUFFS = 60;
/** How long a puff lasts, in seconds, including a moment on the ground. */
export const PUFF_LIFE = 1.1;
/** How long a thrown puff is in the air, in seconds. */
export const PUFF_FLIGHT = 0.5;
const PUFF_GRAVITY = 160;
const PUFF_HEIGHT = 8;

/**
 * Throws `count` puffs of snow from one point towards another, in tiles,
 * landing about PUFF_FLIGHT seconds later. Throws nothing past MAX_PUFFS.
 */
export function throwSnow(puffs: Puff[], from: Point, to: Point, random: () => number, count = 3) {
  for (let i = 0; i < count && puffs.length < MAX_PUFFS; i++) {
    const spread = () => (random() - 0.5) * 0.6;
    puffs.push({
      x: from.x,
      y: from.y,
      z: PUFF_HEIGHT,
      vx: (to.x - from.x + spread()) / PUFF_FLIGHT,
      vy: (to.y - from.y + spread()) / PUFF_FLIGHT,
      vz: (PUFF_GRAVITY * PUFF_FLIGHT) / 2 - PUFF_HEIGHT / PUFF_FLIGHT,
      age: random() * 0.1,
    });
  }
}

/** Lets the puffs fly for `dt` seconds. They stop where they land, and go once they're old. */
export function updatePuffs(puffs: Puff[], dt: number) {
  for (const puff of puffs) {
    puff.age += dt;
    if (puff.z <= 0) continue;
    puff.x += puff.vx * dt;
    puff.y += puff.vy * dt;
    puff.vz -= PUFF_GRAVITY * dt;
    puff.z += puff.vz * dt;
    if (puff.z <= 0) puff.z = 0;
  }
  let kept = 0;
  for (const puff of puffs) if (puff.age < PUFF_LIFE) puffs[kept++] = puff;
  puffs.length = kept;
}
