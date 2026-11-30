/**
 * The snow clearers: a few shovellers who dig the snow off the paths and
 * throw it onto the grass, and a small snowplough that drives a loop round the
 * avenue and the cross paths. They find their way like visitors do, so they
 * never walk onto blocked tiles, and they wait for the player, or walk round
 * them, rather than through them. Plain functions with no canvas or DOM, so
 * Vitest can run them.
 */

import { clearSnow, grassBeside, throwSnow, type Puff, type Snowfield } from './snow';
import {
  createWalker,
  findPath,
  followPath,
  isBlocked,
  strollTiles,
  type MidwayMap,
  type Point,
  type Walker,
} from './world';

export const SHOVELLER_SPEED = 1.3;
export const PLOUGH_SPEED = 1.1;
/** At most this many shovellers, so the midway stays fast. */
export const MAX_SHOVELLERS = 3;
/** How long a shoveller works at a spot before moving on, in seconds. */
export const SHOVEL_SECONDS = 2.4;
/** How long one swing of the shovel takes, in seconds. */
export const SHOVEL_STROKE = 0.8;
/** How far a shovel reaches, in tiles: the tile the shoveller stands on. */
export const SHOVEL_REACH = 0.6;
/** How wide a strip the plough clears either side of its middle, in tiles. */
export const PLOUGH_REACH = 0.75;
/** How close, in tiles, someone ahead can be before a clearer stops for them. */
export const GIVE_WAY = 0.9;
/** How long a clearer waits for someone in the way before going round them, in seconds. */
export const GIVE_WAY_SECONDS = 1;
/** How often the plough throws snow off its blade, in seconds. */
const SPRAY_EVERY = 0.15;

export interface Clearer extends Walker {
  /** Where it's heading. */
  goal?: Point;
  /** How long it has waited for someone in the way, in seconds. */
  waited: number;
}

export interface Shoveller extends Clearer {
  look: number;
  /** Seconds left shovelling here, or 0 when walking or about to. */
  work: number;
  /** Seconds to the end of this swing of the shovel. */
  stroke: number;
}

export interface Plough extends Clearer {
  /** The corners of its loop, as tile centres. */
  route: Point[];
  /** Which corner of the route it's driving to. */
  leg: number;
  /** Seconds until it next throws snow off its blade. */
  spray: number;
}

/** Whether `other` stands close in front of a clearer, along its way. */
export function inTheWay(clearer: Walker, other: Point): boolean {
  const next = clearer.path[0];
  if (!next) return false;
  const ox = other.x - clearer.x;
  const oy = other.y - clearer.y;
  if (Math.hypot(ox, oy) > GIVE_WAY) return false;
  return ox * (next.x - clearer.x) + oy * (next.y - clearer.y) > 0;
}

/** The map with one more tile blocked, for finding a way round someone. */
function withBlocked(map: MidwayMap, at: Point): MidwayMap {
  const index = Math.floor(at.y) * map.width + Math.floor(at.x);
  return { ...map, blocked: map.blocked.map((blocked, i) => blocked || i === index) };
}

/**
 * Moves a clearer along its path for `dt` seconds. When `other` stands in
 * the way it stops, and after a moment finds a way round them. Returns true
 * once it has arrived.
 */
export function stepClearer(
  map: MidwayMap,
  clearer: Clearer,
  dt: number,
  speed: number,
  other?: Point,
): boolean {
  if (clearer.path.length === 0) return true;
  if (!other || !inTheWay(clearer, other)) {
    clearer.waited = 0;
    return followPath(clearer, dt, speed);
  }
  clearer.walking = false;
  clearer.waited += dt;
  if (clearer.waited >= GIVE_WAY_SECONDS && clearer.goal) {
    clearer.waited = 0;
    const around = findPath(withBlocked(map, other), clearer, clearer.goal);
    if (around) clearer.path = around;
  }
  return false;
}

/** A few shovellers, standing on path tiles. Never more than MAX_SHOVELLERS. */
export function createShovellers(map: MidwayMap, count: number, random: () => number): Shoveller[] {
  const tiles = strollTiles(map);
  return Array.from({ length: Math.min(count, MAX_SHOVELLERS) }, (_, look) => {
    const tile = tiles[Math.floor(random() * tiles.length)];
    return {
      ...createWalker({ x: tile.x + 0.5, y: tile.y + 0.5 }),
      waited: 0,
      look,
      work: random() * SHOVEL_SECONDS,
      stroke: SHOVEL_STROKE,
    };
  });
}

/** Of a handful of path tiles picked at random, the one with the deepest snow. */
export function pickSpot(
  tiles: readonly Point[],
  field: Snowfield,
  random: () => number,
  tries = 6,
): Point {
  let best = tiles[Math.floor(random() * tiles.length)];
  for (let i = 1; i < tries; i++) {
    const tile = tiles[Math.floor(random() * tiles.length)];
    if (field.depth[tile.y * field.width + tile.x] > field.depth[best.y * field.width + best.x])
      best = tile;
  }
  return best;
}

/**
 * Moves a shoveller on `dt` seconds. They walk to a snowy bit of path, dig it
 * clear a swing at a time, throwing the snow onto the grass beside them, then
 * move on.
 */
export function updateShoveller(
  map: MidwayMap,
  shoveller: Shoveller,
  field: Snowfield,
  puffs: Puff[],
  dt: number,
  random: () => number,
  other?: Point,
  tiles = strollTiles(map),
) {
  if (shoveller.path.length > 0) {
    if (stepClearer(map, shoveller, dt, SHOVELLER_SPEED, other)) {
      shoveller.work = SHOVEL_SECONDS;
      shoveller.stroke = SHOVEL_STROKE;
    }
    return;
  }
  shoveller.walking = false;
  if (shoveller.work > 0) {
    shoveller.work -= dt;
    shoveller.stroke -= dt;
    if (shoveller.stroke <= 0) {
      shoveller.stroke += SHOVEL_STROKE;
      if (clearSnow(field, shoveller, SHOVEL_REACH) > 0.02) {
        const grass = grassBeside(map, shoveller);
        if (grass) throwSnow(puffs, shoveller, grass, random);
      }
    }
    return;
  }
  const spot = pickSpot(tiles, field, random);
  shoveller.goal = { x: spot.x + 0.5, y: spot.y + 0.5 };
  shoveller.path = findPath(map, shoveller, spot) ?? [];
  // Already standing on the snowiest spot: dig here again.
  if (shoveller.path.length === 0) shoveller.work = SHOVEL_SECONDS;
}

/**
 * The corners of the plough's loop, as tile centres: up one lane of the
 * avenue, out and back along both lanes of the far cross path, down the other
 * lane, then out and back along the near cross path. Corners on blocked tiles
 * are left out.
 */
export function ploughRoute(map: MidwayMap): Point[] {
  const [avenue, far, near] = map.paths;
  const left = avenue.x;
  const right = avenue.x + 1;
  const west = far.x;
  const east = far.x + far.w - 1;
  const corners = [
    [left, near.y + 1],
    [left, far.y + 1],
    [west, far.y + 1],
    [west, far.y],
    [east, far.y],
    [east, far.y + 1],
    [right, far.y + 1],
    [right, near.y],
    [east, near.y],
    [east, near.y + 1],
    [west, near.y + 1],
    [west, near.y],
    [left, near.y],
  ];
  return corners
    .filter(([x, y]) => !isBlocked(map, x, y))
    .map(([x, y]) => ({ x: x + 0.5, y: y + 0.5 }));
}

export function createPlough(map: MidwayMap): Plough {
  const route = ploughRoute(map);
  return { ...createWalker(route[0]), waited: 0, route, leg: 0, spray: 0 };
}

/**
 * Drives the plough on `dt` seconds round its loop, clearing a strip of snow
 * as it goes and throwing it off the side of its blade.
 */
export function updatePlough(
  map: MidwayMap,
  plough: Plough,
  field: Snowfield,
  puffs: Puff[],
  dt: number,
  random: () => number,
  other?: Point,
) {
  if (plough.path.length === 0) {
    plough.leg = (plough.leg + 1) % plough.route.length;
    plough.goal = plough.route[plough.leg];
    plough.path = findPath(map, plough, plough.goal) ?? [];
  }
  const next = plough.path[0];
  stepClearer(map, plough, dt, PLOUGH_SPEED, other);
  const moved = clearSnow(field, plough, PLOUGH_REACH);
  plough.spray -= dt;
  if (next && moved > 0.01 && plough.spray <= 0) {
    plough.spray = SPRAY_EVERY;
    // Off the side of the blade, a little ahead.
    const dx = next.x - plough.x;
    const dy = next.y - plough.y;
    const length = Math.hypot(dx, dy) || 1;
    const to = {
      x: plough.x + (dx / length) * 0.6 - (dy / length) * 1.4,
      y: plough.y + (dy / length) * 0.6 + (dx / length) * 1.4,
    };
    throwSnow(puffs, plough, to, random, 2);
  }
}
