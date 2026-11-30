import { canvasFont, theme } from '../carnival';
import bannerUrl from './aidevcon-banner.png';
import { palette } from './palette';
import { RISE, shellHeight, sparkColor, sparkGlow, type Fireworks } from './fireworks';
import { isChristmasString, lanternFlicker } from './lanterns';
import { SHOVEL_STROKE, type Plough, type Shoveller } from './clearers';
import { PUFF_LIFE, type Flake, type Puff, type Snowfield } from './snow';
import {
  CART_KINDS,
  toScreen,
  type BoothSlot,
  type MidwayMap,
  type Point,
  type Prop,
  type Rect,
  type Walker,
} from './world';

/**
 * Flat, isometric vector drawing for the midway, in world pixels. The caller
 * sets up the canvas transform for the camera and zoom.
 */

type Ctx = CanvasRenderingContext2D;
type Pt = readonly [number, number];

/** A tile position, `z` pixels above the ground, in world pixels. */
function at(x: number, y: number, z = 0): Pt {
  const s = toScreen(x, y);
  return [s.x, s.y - z];
}

/** Screen size of a one-tile radius circle lying on the ground. */
const ISO_RX = 16 * Math.SQRT2;
const ISO_RY = 8 * Math.SQRT2;

function poly(ctx: Ctx, points: readonly Pt[], color: string) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i++) ctx.lineTo(points[i][0], points[i][1]);
  ctx.closePath();
  ctx.fill();
}

function oval(ctx: Ctx, x: number, y: number, rx: number, ry: number, color: string) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}

function stroke(ctx: Ctx, points: readonly Pt[], color: string, width: number) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i++) ctx.lineTo(points[i][0], points[i][1]);
  ctx.stroke();
}

const lerp = (a: number, b: number, s: number) => a + (b - a) * s;

/** A tile-aligned box, `z` pixels off the ground and `h` pixels tall. */
function box(
  ctx: Ctx,
  x: number,
  y: number,
  w: number,
  d: number,
  z: number,
  h: number,
  top: string,
  left: string,
  right: string,
) {
  if (h > 0) {
    poly(
      ctx,
      [at(x, y + d, z), at(x + w, y + d, z), at(x + w, y + d, z + h), at(x, y + d, z + h)],
      left,
    );
    poly(
      ctx,
      [at(x + w, y + d, z), at(x + w, y, z), at(x + w, y, z + h), at(x + w, y + d, z + h)],
      right,
    );
  }
  poly(
    ctx,
    [at(x, y, z + h), at(x + w, y, z + h), at(x + w, y + d, z + h), at(x, y + d, z + h)],
    top,
  );
}

/** A vertical wall from one ground point to another, in alternating colour strips. */
function stripedWall(
  ctx: Ctx,
  a: Point,
  b: Point,
  z: number,
  h: number,
  strips: number,
  colors: readonly string[],
) {
  for (let i = 0; i < strips; i++) {
    const s0 = i / strips;
    const s1 = (i + 1) / strips;
    const x0 = lerp(a.x, b.x, s0);
    const y0 = lerp(a.y, b.y, s0);
    const x1 = lerp(a.x, b.x, s1);
    const y1 = lerp(a.y, b.y, s1);
    poly(
      ctx,
      [at(x0, y0, z), at(x1, y1, z), at(x1, y1, z + h), at(x0, y0, z + h)],
      colors[i % colors.length],
    );
  }
}

/** A scalloped trim hanging from an edge. */
function scallops(
  ctx: Ctx,
  a: Point,
  b: Point,
  z: number,
  count: number,
  depth: number,
  colors: readonly string[],
) {
  for (let i = 0; i < count; i++) {
    const p0 = at(lerp(a.x, b.x, i / count), lerp(a.y, b.y, i / count), z);
    const p1 = at(lerp(a.x, b.x, (i + 1) / count), lerp(a.y, b.y, (i + 1) / count), z);
    ctx.fillStyle = colors[i % colors.length];
    ctx.beginPath();
    ctx.moveTo(p0[0], p0[1]);
    ctx.quadraticCurveTo((p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2 + depth * 2, p1[0], p1[1]);
    ctx.closePath();
    ctx.fill();
  }
}

/** Little triangular flags hanging along a line of screen points. */
function flags(ctx: Ctx, points: readonly Pt[], t: number, size = 5, phase = 0) {
  let n = 0;
  for (let i = 0; i < points.length - 1; i++) {
    const [x0, y0] = points[i];
    const [x1, y1] = points[i + 1];
    const flutter = Math.sin(t * 4 + i * 0.9 + phase) * 1.2;
    ctx.fillStyle = palette.bunting[n++ % palette.bunting.length];
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.lineTo((x0 + x1) / 2 + flutter, (y0 + y1) / 2 + size * 1.4);
    ctx.closePath();
    ctx.fill();
  }
}

function flag(ctx: Ctx, x: number, y: number, t: number, color: string, size = 1) {
  stroke(
    ctx,
    [
      [x, y],
      [x, y - 14 * size],
    ],
    palette.metalShade,
    1.2,
  );
  const wave = Math.sin(t * 5 + x * 0.1) * 1.5 * size;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x, y - 14 * size);
  ctx.quadraticCurveTo(x + 6 * size, y - 16 * size + wave, x + 12 * size, y - 14 * size);
  ctx.lineTo(x + 9 * size, y - 11 * size + wave * 0.5);
  ctx.lineTo(x + 12 * size, y - 8 * size);
  ctx.quadraticCurveTo(x + 6 * size, y - 10 * size + wave, x, y - 8 * size);
  ctx.closePath();
  ctx.fill();
}

/**
 * Draws on a vertical plane facing down-left (parallel to the x axis), so
 * signs and wheels sit in the scene. Local x runs along the plane, local y down.
 */
function onPlane(ctx: Ctx, origin: Pt, paint: () => void) {
  ctx.save();
  ctx.transform(0.894, 0.447, 0, 1, origin[0], origin[1]);
  paint();
  ctx.restore();
}

/** A wooden sign with text, in plane-local coordinates centred on (0, 0). */
function signBoard(
  ctx: Ctx,
  text: string,
  width: number,
  height: number,
  colors: { board: string; edge: string; text: string },
  glow = false,
) {
  ctx.fillStyle = colors.edge;
  ctx.beginPath();
  ctx.roundRect(-width / 2 - 2, -height / 2 - 2, width + 4, height + 4, 4);
  ctx.fill();
  ctx.fillStyle = colors.board;
  ctx.beginPath();
  ctx.roundRect(-width / 2, -height / 2, width, height, 3);
  ctx.fill();
  if (glow) {
    ctx.strokeStyle = palette.gold;
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  ctx.font = canvasFont('small', 'bold');
  const fit = Math.min(
    (height * 0.62) / theme.font.small,
    (width - 8) / ctx.measureText(text).width,
  );
  ctx.save();
  ctx.scale(fit, fit);
  ctx.fillStyle = colors.text;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 0, 1);
  ctx.restore();
}

// ── Patterns ──────────────────────────────────────────────────────────────

/** The classic Japanese geometric patterns the midway's awnings and banners wear. */
type PatternKind = 'asanoha' | 'ichimatsu' | 'seigaiha' | 'kikko';

/**
 * Maps a `w` by `h` patch of local pixels onto the parallelogram running from
 * `origin` to `uEnd` and from `origin` to `vEnd`, clips to it, and paints it.
 * Patterns drawn flat this way follow an awning's slope or a wall's face.
 */
function onPatch(
  ctx: Ctx,
  origin: Pt,
  uEnd: Pt,
  vEnd: Pt,
  w: number,
  h: number,
  paint: () => void,
) {
  ctx.save();
  ctx.transform(
    (uEnd[0] - origin[0]) / w,
    (uEnd[1] - origin[1]) / w,
    (vEnd[0] - origin[0]) / h,
    (vEnd[1] - origin[1]) / h,
    origin[0],
    origin[1],
  );
  ctx.beginPath();
  ctx.rect(0, 0, w, h);
  ctx.clip();
  paint();
  ctx.restore();
}

/**
 * Fills a `w` by `h` area with `ground`, then draws a pattern over it in
 * `ink`, one repeat every `cell` pixels:
 * - asanoha, the hemp leaf: a grid of triangles, each split from its centre;
 * - ichimatsu, checks;
 * - seigaiha, rows of overlapping waves;
 * - kikkō, the tortoiseshell hexagons.
 */
function pattern(
  ctx: Ctx,
  kind: PatternKind,
  w: number,
  h: number,
  cell: number,
  ground: string,
  ink: string,
) {
  ctx.fillStyle = ground;
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = ink;
  ctx.fillStyle = ink;
  ctx.lineWidth = 0.6;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  if (kind === 'ichimatsu') {
    for (let j = 0; j * cell < h; j++) {
      for (let i = j % 2; i * cell < w; i += 2) ctx.rect(i * cell, j * cell, cell, cell);
    }
    ctx.fill();
  } else if (kind === 'asanoha') {
    const rise = (cell * Math.sqrt(3)) / 2;
    const leaf = (a: Pt, b: Pt, c: Pt) => {
      const m: Pt = [(a[0] + b[0] + c[0]) / 3, (a[1] + b[1] + c[1]) / 3];
      ctx.moveTo(a[0], a[1]);
      ctx.lineTo(b[0], b[1]);
      ctx.lineTo(c[0], c[1]);
      ctx.closePath();
      for (const p of [a, b, c]) {
        ctx.moveTo(m[0], m[1]);
        ctx.lineTo(p[0], p[1]);
      }
    };
    for (let r = 0; r * rise < h; r++) {
      const y0 = r * rise;
      const y1 = y0 + rise;
      const shift = (r % 2) * (cell / 2);
      for (let i = -1; i * cell < w + cell; i++) {
        const x = i * cell + shift;
        leaf([x, y0], [x - cell / 2, y1], [x + cell / 2, y1]);
        leaf([x, y0], [x + cell, y0], [x + cell / 2, y1]);
      }
    }
    ctx.stroke();
  } else if (kind === 'kikko') {
    const r = cell / 2;
    const tall = Math.sqrt(3) * r;
    for (let i = 0; i * 1.5 * r < w + r; i++) {
      for (let j = -1; j * tall < h + tall; j++) {
        const cx = i * 1.5 * r;
        const cy = j * tall + (i % 2) * (tall / 2);
        for (const size of [r, r * 0.55]) {
          for (let k = 0; k <= 6; k++) {
            const a = (k / 6) * Math.PI * 2;
            const px = cx + Math.cos(a) * size;
            const py = cy + Math.sin(a) * size;
            if (k === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
        }
      }
    }
    ctx.stroke();
  } else {
    // Seigaiha: each row of waves overlaps the one above it.
    const r = cell / 2;
    for (let j = 0; j * (r / 2) < h + r; j++) {
      const cy = j * (r / 2);
      for (let i = -1; i * 2 * r < w + r * 2; i++) {
        const cx = i * 2 * r + (j % 2) * r;
        ctx.beginPath();
        ctx.arc(cx, cy, r, Math.PI, 0);
        ctx.closePath();
        ctx.fillStyle = ground;
        ctx.fill();
        ctx.beginPath();
        for (const k of [1, 0.66, 0.33]) {
          ctx.moveTo(cx + r * k, cy);
          ctx.arc(cx, cy, r * k, 0, Math.PI, true);
        }
        ctx.stroke();
      }
    }
  }
}

/** Device pixels per local pixel a pattern is drawn at: sharp at the closest zoom. */
const PATTERN_SCALE = 5;
const patterns = new Map<string, HTMLCanvasElement>();

/**
 * Draws a pattern (see `pattern`) over a `w` by `h` area at (0, 0). Each one
 * is drawn once onto a small canvas and reused, so a frame costs one image
 * per awning or banner, however busy its pattern.
 */
function drawPattern(
  ctx: Ctx,
  kind: PatternKind,
  w: number,
  h: number,
  cell: number,
  ground: string,
  ink: string,
) {
  const key = [kind, w, h, cell, ground, ink].join();
  let image = patterns.get(key);
  if (!image) {
    image = document.createElement('canvas');
    image.width = Math.ceil(w * PATTERN_SCALE);
    image.height = Math.ceil(h * PATTERN_SCALE);
    const paint = image.getContext('2d')!;
    paint.scale(PATTERN_SCALE, PATTERN_SCALE);
    pattern(paint, kind, w, h, cell, ground, ink);
    patterns.set(key, image);
  }
  ctx.drawImage(image, 0, 0, w, h);
}

// ── Ground ────────────────────────────────────────────────────────────────

/** The world-pixel height of the horizon; the field runs off to it. */
export const HORIZON = -24;

function hash(x: number, y: number, salt = 0): number {
  let h = (x * 374761393 + y * 668265263 + salt * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function rectPoints(r: Rect, lift = 0): Pt[] {
  return [
    at(r.x, r.y, lift),
    at(r.x + r.w, r.y, lift),
    at(r.x + r.w, r.y + r.h, lift),
    at(r.x, r.y + r.h, lift),
  ];
}

/** The world-pixel box the pre-drawn ground layer covers. */
export function groundBounds(map: MidwayMap): Box {
  return {
    left: -map.height * 16 - 64,
    right: map.width * 16 + 64,
    top: -64,
    bottom: (map.width + map.height) * 8 + 4,
  };
}

/**
 * The open field round the midway, filling the view from the horizon down,
 * under `cover` of snow (0 to 1) and the morning mist.
 */
export function drawField(ctx: Ctx, view: Box, cover = 0) {
  const width = view.right - view.left;
  const height = Math.max(0, view.bottom - HORIZON);
  ctx.fillStyle = palette.haze;
  ctx.fillRect(view.left, HORIZON, width, 6);
  ctx.fillStyle = palette.grass;
  ctx.fillRect(view.left, HORIZON + 6, width, height);
  ctx.globalAlpha = Math.min(1, cover) * 0.92;
  ctx.fillStyle = palette.snow;
  ctx.fillRect(view.left, HORIZON + 6, width, height);
  ctx.globalAlpha = 1;
  const mist = ctx.createLinearGradient(0, HORIZON - 4, 0, HORIZON + 70);
  mist.addColorStop(0, palette.mist);
  mist.addColorStop(1, palette.mistClear);
  ctx.fillStyle = mist;
  ctx.fillRect(view.left, HORIZON - 4, width, 74);
}

/**
 * The most pixels the ground layer may use. Safari refuses canvases over
 * 16,777,216 pixels, and a long midway on a sharp screen would pass that.
 */
const MAX_GROUND_PIXELS = 16_000_000;

export interface GroundLayer {
  canvas: HTMLCanvasElement;
  /** Device pixels per world pixel the layer was drawn at. */
  scale: number;
}

/**
 * Draws the parts of the ground that never change (the grass, paths, trees
 * and the hedge's back two sides) once, onto an off-screen canvas covering
 * groundBounds(map). It uses `scale` device pixels per world pixel, or less
 * when that would make the canvas too big, so its size stays bounded however
 * long the midway grows.
 */
export function drawGroundLayer(map: MidwayMap, wanted: number): GroundLayer {
  const bounds = groundBounds(map);
  const area = (bounds.right - bounds.left) * (bounds.bottom - bounds.top);
  const scale = Math.min(wanted, Math.sqrt(MAX_GROUND_PIXELS / area));
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil((bounds.right - bounds.left) * scale);
  canvas.height = Math.ceil((bounds.bottom - bounds.top) * scale);
  const ctx = canvas.getContext('2d')!;
  ctx.setTransform(scale, 0, 0, scale, -bounds.left * scale, -bounds.top * scale);

  // Lighter plots of grass inside the hedge, raised a little above the paths.
  poly(ctx, rectPoints({ x: 0, y: 0, w: map.width, h: map.height }), palette.grassLight);
  for (const path of map.paths) poly(ctx, rectPoints(path, 3), palette.grassEdge);
  for (const path of map.paths) poly(ctx, rectPoints(path), palette.path);

  // Tufts of grass.
  ctx.strokeStyle = palette.grassDark;
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let y = 1; y < map.height - 1; y++) {
    for (let x = 1; x < map.width - 1; x++) {
      if (map.ground[y * map.width + x] !== 'grass' || hash(x, y) > 0.5) continue;
      const [px, py] = at(x + hash(x, y, 1), y + hash(x, y, 2));
      ctx.moveTo(px - 2, py - 2);
      ctx.lineTo(px, py);
      ctx.lineTo(px + 2, py - 3);
    }
  }
  ctx.stroke();

  // Trees out in the field behind the midway.
  for (let i = 0; i < map.width; i += 2) tree(ctx, i + 0.5 + hash(i, 1) * 0.6, -1.4 - hash(i, 2));
  for (let i = 2; i < map.height; i += 2) tree(ctx, -1.4 - hash(1, i), i + 0.5 + hash(2, i) * 0.6);

  hedge(ctx, { x: 0, y: 0, w: map.width, h: 1 });
  hedge(ctx, { x: 0, y: 0, w: 1, h: map.height });
  return { canvas, scale };
}

function tree(ctx: Ctx, x: number, y: number) {
  const [px, py] = at(x, y);
  oval(ctx, px + 4, py + 1, 12, 5, palette.shadow);
  poly(
    ctx,
    [
      [px - 1.5, py],
      [px + 1.5, py],
      [px + 1.5, py - 12],
      [px - 1.5, py - 12],
    ],
    palette.woodDark,
  );
  oval(ctx, px, py - 20, 11, 11, palette.hedgeDark);
  oval(ctx, px - 2, py - 22, 9, 9, palette.hedge);
  oval(ctx, px - 4, py - 25, 4, 4, palette.hedgeLight);
  // Frost on the branches.
  oval(ctx, px - 2, py - 29, 7, 3, palette.snow);
  oval(ctx, px + 5, py - 22, 4, 2, palette.snowShade);
  oval(ctx, px - 8, py - 19, 3.5, 1.8, palette.snowShade);
}

function hedge(ctx: Ctx, area: Rect) {
  box(
    ctx,
    area.x + 0.15,
    area.y + 0.15,
    area.w - 0.3,
    area.h - 0.3,
    0,
    9,
    palette.hedgeLight,
    palette.hedge,
    palette.hedgeDark,
  );
}

/** Snow along the top of a stretch of hedge. */
function hedgeSnow(ctx: Ctx, area: Rect, cover: number) {
  if (cover <= 0) return;
  ctx.globalAlpha = Math.min(1, cover);
  poly(
    ctx,
    rectPoints(
      { x: area.x + 0.2, y: area.y + 0.2, w: area.w - 0.4, h: area.h - 0.4 },
      9 + cover * 2,
    ),
    palette.snow,
  );
  ctx.globalAlpha = 1;
}

/** The hedge's front two sides, which can stand in front of anything, with `cover` of snow on top. */
export function drawFrontHedge(ctx: Ctx, map: MidwayMap, cover = 0) {
  const h = map.height - 1;
  const sides: Rect[] = [
    { x: map.width - 1, y: 1, w: 1, h: map.height - 1 },
    { x: 1, y: h, w: map.avenueX - 1, h: 1 },
    { x: map.avenueX + 2, y: h, w: map.width - map.avenueX - 3, h: 1 },
  ];
  for (const side of sides) {
    hedge(ctx, side);
    hedgeSnow(ctx, side, cover);
  }
}

/** How many shades of depth the snow on the ground is drawn in. */
const SNOW_STEPS = 8;

/**
 * The snow lying on the ground inside the hedge, and on the hedge's back two
 * sides. Tiles of about the same depth are filled together, so the whole
 * covering takes a handful of fills.
 */
export function drawSnow(ctx: Ctx, map: MidwayMap, field: Snowfield) {
  ctx.fillStyle = palette.snow;
  for (let step = 1; step <= SNOW_STEPS; step++) {
    ctx.beginPath();
    let any = false;
    for (let y = 1; y < map.height - 1; y++) {
      for (let x = 1; x < map.width - 1; x++) {
        const depth = field.depth[y * map.width + x];
        if (Math.round(depth * SNOW_STEPS) !== step) continue;
        const points = rectPoints({ x, y, w: 1, h: 1 });
        ctx.moveTo(points[0][0], points[0][1]);
        for (let i = 1; i < 4; i++) ctx.lineTo(points[i][0], points[i][1]);
        ctx.closePath();
        any = true;
      }
    }
    if (!any) continue;
    ctx.globalAlpha = (step / SNOW_STEPS) * 0.92;
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  hedgeSnow(ctx, { x: 0, y: 0, w: map.width, h: 1 }, field.cover);
  hedgeSnow(ctx, { x: 0, y: 1, w: 1, h: map.height - 1 }, field.cover);
}

// ── Round things: tents, the big top, the carousel ────────────────────────

interface Stripes {
  a: string;
  aShade: string;
  b: string;
  bShade: string;
}

const RED: Stripes = {
  a: palette.red,
  aShade: palette.redShade,
  b: palette.cream,
  bShade: palette.creamShade,
};
const GOLD: Stripes = {
  a: palette.gold,
  aShade: palette.goldShade,
  b: palette.cream,
  bShade: palette.creamShade,
};
const BLUE: Stripes = {
  a: palette.blue,
  aShade: palette.blueShade,
  b: palette.cream,
  bShade: palette.creamShade,
};
const JADE: Stripes = {
  a: palette.jade,
  aShade: palette.jadeShade,
  b: palette.cream,
  bShade: palette.creamShade,
};
const TENT_COLORS = [GOLD, JADE, BLUE, RED] as const;
const SNOW: Stripes = {
  a: palette.snow,
  aShade: palette.snowShade,
  b: palette.snow,
  bShade: palette.snowShade,
};

/** A flat layer of snow, `amount` (0 to 1) deep, on top of a box's lid at height `z`. */
function snowLid(ctx: Ctx, x: number, y: number, w: number, d: number, z: number, amount: number) {
  if (amount <= 0.02) return;
  const inset = 0.04;
  box(
    ctx,
    x + inset,
    y + inset,
    w - inset * 2,
    d - inset * 2,
    z,
    amount * 3,
    palette.snow,
    palette.snowShade,
    palette.snowShade,
  );
}

function rimPoint(c: Pt, r: number, angle: number, z: number): Pt {
  return [c[0] + Math.cos(angle) * r * ISO_RX, c[1] + Math.sin(angle) * r * ISO_RY - z];
}

/** The front half of a striped cylinder. */
function cylinder(ctx: Ctx, c: Pt, r: number, z: number, h: number, colors: Stripes, count = 16) {
  for (let k = 0; k < count; k++) {
    const a0 = Math.max(0, (k / count) * Math.PI * 2);
    const a1 = Math.min(Math.PI, ((k + 1) / count) * Math.PI * 2);
    if (a1 <= a0) continue;
    const points: Pt[] = [];
    for (let i = 0; i <= 4; i++) points.push(rimPoint(c, r, lerp(a0, a1, i / 4), z));
    for (let i = 4; i >= 0; i--) points.push(rimPoint(c, r, lerp(a0, a1, i / 4), z + h));
    const shade = (a0 + a1) / 2 < Math.PI * 0.35;
    poly(
      ctx,
      points,
      k % 2 === 0 ? (shade ? colors.aShade : colors.a) : shade ? colors.bShade : colors.b,
    );
  }
}

/** A striped, slightly domed cone roof. `turn` spins the stripes. */
function dome(
  ctx: Ctx,
  c: Pt,
  r: number,
  z: number,
  h: number,
  colors: Stripes,
  turn = 0,
  count = 16,
) {
  const apex: Pt = [c[0], c[1] - z - h];
  const wedges = Array.from({ length: count }, (_, k) => {
    const a0 = turn + (k / count) * Math.PI * 2;
    const a1 = turn + ((k + 1) / count) * Math.PI * 2;
    return { k, a0, a1, mid: (a0 + a1) / 2 };
  }).sort((p, q) => Math.sin(p.mid) - Math.sin(q.mid));
  for (const { k, a0, a1, mid } of wedges) {
    const control = (angle: number) => rimPoint(c, r * 0.92, angle, z + h * 0.6);
    const start = rimPoint(c, r, a0, z);
    const end = rimPoint(c, r, a1, z);
    const c0 = control(a0);
    const c1 = control(a1);
    ctx.beginPath();
    ctx.moveTo(apex[0], apex[1]);
    ctx.quadraticCurveTo(c0[0], c0[1], start[0], start[1]);
    for (let i = 1; i <= 3; i++) {
      const p = rimPoint(c, r, lerp(a0, a1, i / 3), z);
      ctx.lineTo(p[0], p[1]);
    }
    ctx.lineTo(end[0], end[1]);
    ctx.quadraticCurveTo(c1[0], c1[1], apex[0], apex[1]);
    const shade = Math.cos(mid) > 0.45;
    ctx.fillStyle =
      k % 2 === 0 ? (shade ? colors.aShade : colors.a) : shade ? colors.bShade : colors.b;
    ctx.fill();
  }
}

/** Scallops round the front of a circle. */
function scallopRing(
  ctx: Ctx,
  c: Pt,
  r: number,
  z: number,
  count: number,
  depth: number,
  colors: readonly string[],
) {
  for (let k = 0; k < count; k++) {
    const a0 = (k / count) * Math.PI;
    const a1 = ((k + 1) / count) * Math.PI;
    const p0 = rimPoint(c, r, a0, z);
    const p1 = rimPoint(c, r, a1, z);
    const m = rimPoint(c, r * 1.02, (a0 + a1) / 2, z - depth * 2);
    ctx.fillStyle = colors[k % colors.length];
    ctx.beginPath();
    ctx.moveTo(p0[0], p0[1]);
    ctx.quadraticCurveTo(m[0], m[1], p1[0], p1[1]);
    ctx.closePath();
    ctx.fill();
  }
}

function ringFlags(ctx: Ctx, c: Pt, r: number, z: number, t: number, count = 14) {
  const points: Pt[] = [];
  for (let i = 0; i <= count; i++) {
    const angle = 0.08 + (i / count) * (Math.PI - 0.16);
    points.push(rimPoint(c, r, angle, z));
  }
  flags(ctx, points, t, 3.5);
}

function knob(ctx: Ctx, x: number, y: number) {
  oval(ctx, x, y, 3, 3, palette.gold);
  oval(ctx, x - 1, y - 1, 1.2, 1.2, palette.cream);
}

function roundTent(
  ctx: Ctx,
  cx: number,
  cy: number,
  r: number,
  wall: number,
  roof: number,
  colors: Stripes,
  t: number,
  flagColor: string = palette.gold,
  snow = 0,
) {
  const c = at(cx, cy);
  oval(ctx, c[0] + 8, c[1] + 4, r * ISO_RX * 1.15, r * ISO_RY * 1.15, palette.shadow);
  cylinder(ctx, c, r, 0, wall, colors);
  // The door, with its curtains tied back.
  const door: Pt[] = [];
  for (let i = 0; i <= 6; i++)
    door.push(rimPoint(c, r, lerp(Math.PI / 2 - 0.24, Math.PI / 2 + 0.24, i / 6), 0));
  const top = rimPoint(c, r, Math.PI / 2, wall * 0.85);
  poly(
    ctx,
    [...door, [door[6][0], top[1] + 6], [top[0], top[1]], [door[0][0], top[1] + 6]],
    palette.opening,
  );
  stroke(ctx, [door[0], [door[0][0] + 2, top[1] + 8], [top[0], top[1]]], palette.gold, 2);
  stroke(ctx, [door[6], [door[6][0] - 2, top[1] + 8], [top[0], top[1]]], palette.gold, 2);

  scallopRing(ctx, c, r * 1.02, wall, 10, 3, [colors.a, colors.b]);
  dome(ctx, c, r * 1.12, wall, roof, colors);
  if (snow > 0.02) {
    // Snow settles from the top of the roof down.
    const share = 0.25 + snow * 0.45;
    dome(ctx, c, r * 1.12 * share, wall + roof * (1 - share), roof * share, SNOW);
  }
  scallopRing(ctx, c, r * 1.12, wall, 12, 4, [colors.a, colors.b]);
  ringFlags(ctx, c, r * 1.05, wall + 2, t);
  const apex = c[1] - wall - roof;
  knob(ctx, c[0], apex);
  flag(ctx, c[0], apex - 2, t, flagColor);
}

function bigTop(ctx: Ctx, prop: Prop, t: number, snow: number) {
  const cx = prop.x + prop.w / 2;
  const cy = prop.y + prop.h / 2;
  roundTent(ctx, cx, cy, 1.9, 38, 46, RED, t, palette.red, snow);
  const c = at(cx, cy);
  // A second ring of bunting, and gold lights round the wall.
  ringFlags(ctx, c, 1.5, 38 + 22, t, 12);
  for (let i = 0; i < 9; i++) {
    const angle = 0.2 + (i / 8) * (Math.PI - 0.4);
    const p = rimPoint(c, 1.92, angle, 10);
    oval(ctx, p[0], p[1], 1.4, 1.4, Math.sin(t * 4 + i) > 0 ? palette.gold : palette.cream);
  }
}

function carousel(ctx: Ctx, prop: Prop, t: number, snow: number) {
  const cx = prop.x + prop.w / 2;
  const cy = prop.y + prop.h / 2;
  const c = at(cx, cy);
  const turn = t * 0.5;
  const r = 1.75;
  oval(ctx, c[0] + 8, c[1] + 4, r * ISO_RX * 1.1, r * ISO_RY * 1.1, palette.shadow);
  cylinder(ctx, c, r, 0, 6, RED, 24);
  oval(ctx, c[0], c[1] - 6, r * ISO_RX, r * ISO_RY, palette.pink);
  oval(ctx, c[0], c[1] - 6, r * ISO_RX * 0.82, r * ISO_RY * 0.82, palette.pinkShade);

  const roofZ = 46;
  const horses = Array.from({ length: 8 }, (_, i) => {
    const angle = turn + (i / 8) * Math.PI * 2;
    return { i, angle, base: rimPoint(c, r * 0.72, angle, 6) };
  });
  const drawHorse = ({ i, angle, base }: (typeof horses)[number]) => {
    const bob = Math.sin(t * 3 + i * 1.4) * 3;
    const [x, y] = base;
    stroke(
      ctx,
      [
        [x, y],
        [x, y - (roofZ - 6) + (Math.sin(angle) * r * ISO_RY) / 4],
      ],
      palette.gold,
      1.4,
    );
    const facing = Math.cos(angle + Math.PI / 2) < 0 ? -1 : 1;
    const color = i % 2 ? palette.cream : palette.woodLight;
    const hy = y - 16 + bob;
    oval(ctx, x, hy, 6, 3.2, color);
    poly(
      ctx,
      [
        [x + facing * 4, hy - 1],
        [x + facing * 7, hy - 7],
        [x + facing * 9, hy - 6],
        [x + facing * 6, hy + 1],
      ],
      color,
    );
    stroke(
      ctx,
      [
        [x - 4, hy + 2],
        [x - 5, hy + 7],
      ],
      color,
      1.4,
    );
    stroke(
      ctx,
      [
        [x + 4, hy + 2],
        [x + 5, hy + 7],
      ],
      color,
      1.4,
    );
    poly(
      ctx,
      [
        [x - 2, hy - 3],
        [x + 2, hy - 3],
        [x + 1, hy - 1],
        [x - 1, hy - 1],
      ],
      palette.red,
    );
  };
  horses.filter((h) => Math.sin(h.angle) < 0).forEach(drawHorse);
  const column = rimPoint(c, 0, 0, 6);
  poly(
    ctx,
    [
      [column[0] - 5, column[1]],
      [column[0] + 5, column[1]],
      [column[0] + 5, c[1] - roofZ],
      [column[0] - 5, c[1] - roofZ],
    ],
    palette.gold,
  );
  poly(
    ctx,
    [
      [column[0] - 2, column[1]],
      [column[0] + 2, column[1]],
      [column[0] + 2, c[1] - roofZ],
      [column[0] - 2, c[1] - roofZ],
    ],
    palette.red,
  );
  horses.filter((h) => Math.sin(h.angle) >= 0).forEach(drawHorse);

  dome(ctx, c, r * 1.15, roofZ, 26, RED, turn);
  if (snow > 0.02) {
    const share = 0.25 + snow * 0.45;
    dome(ctx, c, r * 1.15 * share, roofZ + 26 * (1 - share), 26 * share, SNOW);
  }
  scallopRing(ctx, c, r * 1.15, roofZ, 14, 4, [palette.red, palette.cream]);
  ringFlags(ctx, c, r * 1.05, roofZ - 6, t, 16);
  knob(ctx, c[0], c[1] - roofZ - 26);
  flag(ctx, c[0], c[1] - roofZ - 28, t, palette.gold);
}

// ── Square things ─────────────────────────────────────────────────────────

/** A tent with a ridged roof running along the x axis. */
function peakedTent(ctx: Ctx, prop: Prop, t: number, snow: number) {
  const colors = prop.variant % 2 === 0 ? BLUE : RED;
  const x0 = prop.x + 0.2;
  const x1 = prop.x + prop.w - 0.2;
  const y0 = prop.y + 0.25;
  const y1 = prop.y + prop.h - 0.25;
  const ym = (y0 + y1) / 2;
  const wall = 24;
  const roof = 26;
  const eave = 0.18;

  poly(ctx, rectPoints({ x: x0 + 0.3, y: y0 + 0.3, w: x1 - x0, h: y1 - y0 }), palette.shadow);
  // The back of the roof, mostly hidden behind the front.
  poly(
    ctx,
    [
      at(x0 - 0.1, y0 - eave, wall - 3),
      at(x1 + 0.1, y0 - eave, wall - 3),
      at(x1 + 0.1, ym, wall + roof),
      at(x0 - 0.1, ym, wall + roof),
    ],
    colors.aShade,
  );

  // The gable end, striped up to the roof line.
  const strips = 10;
  const half = (y1 - y0) / 2;
  const height = (y: number) => wall + roof * (1 - Math.abs(y - ym) / half);
  for (let i = 0; i < strips; i++) {
    const ya = lerp(y1, y0, i / strips);
    const yb = lerp(y1, y0, (i + 1) / strips);
    const points: Pt[] = [at(x1, ya, 0), at(x1, yb, 0), at(x1, yb, height(yb))];
    if ((ya - ym) * (yb - ym) < 0) points.push(at(x1, ym, height(ym)));
    points.push(at(x1, ya, height(ya)));
    poly(ctx, points, i % 2 === 0 ? colors.aShade : colors.bShade);
  }
  stripedWall(ctx, { x: x0, y: y1 }, { x: x1, y: y1 }, 0, wall, 14, [colors.a, colors.b]);
  // The entrance, on the gable end.
  const door = [
    at(x1, ym + 0.35, 0),
    at(x1, ym - 0.35, 0),
    at(x1, ym - 0.2, wall * 0.8),
    at(x1, ym, wall * 0.95),
    at(x1, ym + 0.2, wall * 0.8),
  ];
  poly(ctx, door, palette.opening);
  stroke(ctx, [door[0], door[4], door[3]], palette.gold, 1.6);
  stroke(ctx, [door[1], door[2], door[3]], palette.gold, 1.6);

  // The front of the roof.
  const roofStrips = 12;
  for (let i = 0; i < roofStrips; i++) {
    const xa = lerp(x0 - 0.1, x1 + 0.1, i / roofStrips);
    const xb = lerp(x0 - 0.1, x1 + 0.1, (i + 1) / roofStrips);
    poly(
      ctx,
      [
        at(xa, y1 + eave, wall - 3),
        at(xb, y1 + eave, wall - 3),
        at(xb, ym, wall + roof),
        at(xa, ym, wall + roof),
      ],
      i % 2 === 0 ? colors.a : colors.b,
    );
  }
  poly(
    ctx,
    [
      at(x1 + 0.1, y1 + eave, wall - 3),
      at(x1 + 0.1, ym, wall + roof),
      at(x1 + 0.1, ym, wall + roof - 2),
      at(x1 + 0.1, y1 + eave, wall - 5),
    ],
    colors.aShade,
  );
  if (snow > 0.02) {
    // Snow from the ridge partway down the front of the roof.
    const share = 0.2 + snow * 0.6;
    const yl = lerp(ym, y1 + eave, share);
    const zl = lerp(wall + roof, wall - 3, share);
    poly(
      ctx,
      [
        at(x0 - 0.1, ym, wall + roof),
        at(x1 + 0.1, ym, wall + roof),
        at(x1 + 0.1, yl, zl),
        at(x0 - 0.1, yl, zl),
      ],
      palette.snow,
    );
    stroke(ctx, [at(x0 - 0.1, yl, zl), at(x1 + 0.1, yl, zl)], palette.snowShade, 1.2);
  }
  scallops(ctx, { x: x0 - 0.1, y: y1 + eave }, { x: x1 + 0.1, y: y1 + eave }, wall - 3, 12, 3, [
    colors.a,
    colors.b,
  ]);
  const eaveLine: Pt[] = [];
  for (let i = 0; i <= 16; i++) eaveLine.push(at(lerp(x0, x1, i / 16), y1 + eave, wall - 7));
  flags(ctx, eaveLine, t, 3.5, prop.x);
  const ridgeFront = at(x1 + 0.1, ym, wall + roof);
  const ridgeBack = at(x0 - 0.1, ym, wall + roof);
  flag(ctx, ridgeBack[0], ridgeBack[1], t, palette.gold);
  flag(ctx, ridgeFront[0], ridgeFront[1], t + 1, palette.red);
}

function wheel(ctx: Ctx, x: number, y: number, r: number) {
  oval(ctx, x, y, r, r, palette.woodDark);
  oval(ctx, x, y, r * 0.65, r * 0.65, palette.gold);
  oval(ctx, x, y, r * 0.25, r * 0.25, palette.woodDark);
}

function wagon(ctx: Ctx, prop: Prop, snow: number) {
  const body =
    prop.variant % 2 === 0
      ? { top: palette.red, left: palette.red, right: palette.redShade }
      : { top: palette.blue, left: palette.blue, right: palette.blueShade };
  const x = prop.x + 0.1;
  const y = prop.y + 0.1;
  const w = prop.w - 0.2;
  const d = prop.h - 0.25;
  poly(ctx, rectPoints({ x: x + 0.3, y: y + 0.3, w, h: d }), palette.shadow);
  box(ctx, x, y, w, d, 7, 24, body.top, body.left, body.right);
  // Cage bars along the side.
  for (let i = 1; i < 14; i++) {
    const bx = lerp(x + 0.3, x + w - 0.3, i / 14);
    stroke(ctx, [at(bx, y + d, 11), at(bx, y + d, 27)], palette.cream, 1.4);
  }
  poly(
    ctx,
    [
      at(x + 0.25, y + d, 11),
      at(x + w - 0.25, y + d, 11),
      at(x + w - 0.25, y + d, 12.5),
      at(x + 0.25, y + d, 12.5),
    ],
    palette.gold,
  );
  box(
    ctx,
    x - 0.05,
    y - 0.05,
    w + 0.1,
    d + 0.1,
    31,
    3,
    palette.gold,
    palette.goldShade,
    palette.goldShade,
  );
  snowLid(ctx, x - 0.05, y - 0.05, w + 0.1, d + 0.1, 34, snow);
  // A gold crest on the side, and the wheels.
  const crest = at(x + w / 2, y + d, 33);
  oval(ctx, crest[0], crest[1] - 2, 7, 4, palette.gold);
  for (const wx of [x + 0.45, x + w - 0.45]) {
    const p = at(wx, y + d + 0.02, 6);
    wheel(ctx, p[0], p[1], 6);
  }
}

function person(
  ctx: Ctx,
  x: number,
  y: number,
  look: Look,
  options: { swing?: number; back?: boolean; dir?: number; player?: boolean; t?: number } = {},
) {
  const swing = options.swing ?? 0;
  const dir = options.dir ?? 1;
  oval(ctx, x, y, 5, 2, palette.shadow);
  if (options.player) {
    ctx.strokeStyle = palette.gold;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.ellipse(x, y, 8, 3.5, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Tabi socks peeping out under the hem, stepping as they walk.
  stroke(
    ctx,
    [
      [x - 1.6 + swing * 1.2, y - 3],
      [x - 1.6 + swing * 1.6, y - 1],
    ],
    palette.tabi,
    2.2,
  );
  stroke(
    ctx,
    [
      [x + 1.6 - swing * 1.2, y - 3],
      [x + 1.6 - swing * 1.6, y - 1],
    ],
    palette.tabi,
    2.2,
  );
  // The kimono, flaring a little to the hem.
  poly(
    ctx,
    [
      [x - 4, y - 16.5],
      [x + 4, y - 16.5],
      [x + 4.6, y - 2.5],
      [x - 4.6, y - 2.5],
    ],
    look.kimono,
  );
  if (!options.back) {
    // The collar crossing over, left over right.
    stroke(
      ctx,
      [
        [x - 2.2, y - 16.5],
        [x + 0.8, y - 11],
      ],
      palette.cream,
      0.9,
    );
  }
  oval(ctx, x, y - 10, 4.2, 1.6, look.obi);
  ctx.fillStyle = look.obi;
  ctx.fillRect(x - 4.1, y - 11.4, 8.2, 2.6);
  if (look.haori) {
    // A haori jacket over the top, open down the front.
    const open = options.back ? 0 : 1.3;
    poly(
      ctx,
      [
        [x - 4.4, y - 16.8],
        [x - open, y - 16.8],
        [x - open, y - 7],
        [x - 4.9, y - 7],
      ],
      look.haori,
    );
    poly(
      ctx,
      [
        [x + open, y - 16.8],
        [x + 4.4, y - 16.8],
        [x + 4.9, y - 7],
        [x + open, y - 7],
      ],
      look.haori,
    );
  }
  // Wide sleeves, with the hands just showing.
  const sleeve = look.haori ?? look.kimono;
  stroke(
    ctx,
    [
      [x - 4, y - 15],
      [x - 5 - swing, y - 9.5],
    ],
    sleeve,
    3.2,
  );
  stroke(
    ctx,
    [
      [x + 4, y - 15],
      [x + 5 + swing, y - 9.5],
    ],
    sleeve,
    3.2,
  );
  oval(ctx, x - 5.2 - swing, y - 8.2, 1, 1, look.skin);
  oval(ctx, x + 5.2 + swing, y - 8.2, 1, 1, look.skin);
  oval(ctx, x, y - 20.5, 4, 4, look.skin);
  ctx.fillStyle = look.hair;
  ctx.beginPath();
  if (options.back) ctx.arc(x, y - 20.8, 4.2, 0, Math.PI * 2);
  else ctx.arc(x, y - 21, 4.2, Math.PI * 1.05, Math.PI * 1.95);
  ctx.fill();
  if (!options.back) {
    oval(ctx, x - 1.5 + dir, y - 20.3, 0.6, 0.7, palette.ink);
    oval(ctx, x + 1.5 + dir, y - 20.3, 0.6, 0.7, palette.ink);
  }
  // A winter scarf, its end hanging down one side.
  ctx.fillStyle = look.scarf;
  ctx.beginPath();
  ctx.roundRect(x - 3.6, y - 18, 7.2, 2.4, 1.2);
  ctx.fill();
  poly(
    ctx,
    [
      [x + dir * 1.2, y - 16.5],
      [x + dir * 3.2, y - 16.5],
      [x + dir * 3.6 + swing * 0.5, y - 11.5],
      [x + dir * 1.8 + swing * 0.5, y - 11.5],
    ],
    look.scarf,
  );
  if (look.cap) {
    ctx.fillStyle = look.cap;
    ctx.beginPath();
    ctx.arc(x, y - 22, 4.4, Math.PI, Math.PI * 2);
    ctx.fill();
    if (!options.back)
      poly(
        ctx,
        [
          [x, y - 22.5],
          [x + dir * 7, y - 22.5],
          [x + dir * 7, y - 21.3],
          [x, y - 21.3],
        ],
        look.cap,
      );
  }
  if (options.player) {
    const hop = Math.sin((options.t ?? 0) * 5) * 1.5;
    poly(
      ctx,
      [
        [x - 4, y - 34 + hop],
        [x + 4, y - 34 + hop],
        [x, y - 29 + hop],
      ],
      palette.gold,
    );
  }
}

function cart(ctx: Ctx, prop: Prop, t: number) {
  const kind = prop.variant % CART_KINDS.length;
  const x = prop.x + 0.18;
  const y = prop.y + 0.3;
  const w = 0.64;
  const d = 0.45;
  const look = visitorLook(prop.x + prop.y);
  // The vendor stands behind the cart.
  const vendor = at(prop.x + 0.5, prop.y + 0.12);
  person(ctx, vendor[0], vendor[1], { ...look, haori: palette.cream, cap: palette.red });
  poly(ctx, rectPoints({ x: x + 0.15, y: y + 0.15, w, h: d }), palette.shadow);

  const body =
    kind === 0
      ? { top: palette.cream, left: palette.red, right: palette.redShade }
      : kind === 1
        ? { top: palette.cream, left: palette.pink, right: palette.pinkShade }
        : { top: palette.cream, left: palette.blue, right: palette.blueShade };
  box(ctx, x, y, w, d, 5, 14, body.top, body.left, body.right);
  stripedWall(ctx, { x, y: y + d }, { x: x + w, y: y + d }, 9, 3, 6, [palette.cream, body.left]);
  const wheelAt = at(x + w * 0.3, y + d + 0.02, 5);
  wheel(ctx, wheelAt[0], wheelAt[1], 5);
  const top = at(x + w / 2, y + d / 2, 19);

  if (kind === 0) {
    box(
      ctx,
      x + 0.06,
      y + 0.06,
      w - 0.12,
      d - 0.12,
      19,
      10,
      palette.glassTop,
      palette.glass,
      palette.glassShade,
    );
    for (let i = 0; i < 9; i++)
      oval(
        ctx,
        top[0] - 8 + (i % 5) * 4,
        top[1] - 3 - Math.floor(i / 5) * 3 - (i % 2),
        2,
        2,
        palette.cream,
      );
    box(ctx, x, y, w, d, 29, 2, palette.red, palette.red, palette.redShade);
  } else if (kind === 1) {
    for (let i = 0; i < 3; i++) {
      const sx = top[0] - 7 + i * 7;
      const bob = Math.sin(t * 2 + i) * 0.5;
      stroke(
        ctx,
        [
          [sx, top[1]],
          [sx, top[1] - 9],
        ],
        palette.cream,
        1,
      );
      oval(ctx, sx, top[1] - 13 + bob, 4.5, 4.5, palette.pink);
      oval(ctx, sx - 1.5, top[1] - 14.5 + bob, 1.8, 1.8, palette.cream);
    }
  } else if (kind === 2) {
    stroke(ctx, [top, [top[0], top[1] - 22]], palette.metalShade, 1.2);
    dome(ctx, [top[0], top[1] - 18], 0.75, 0, 9, BLUE, 0, 10);
    for (let i = 0; i < 3; i++)
      oval(
        ctx,
        top[0] - 6 + i * 6,
        top[1] - 2,
        2.5,
        2.5,
        [palette.pink, palette.cream, palette.woodLight][i],
      );
  } else {
    // A giant drink on the roof.
    const [cx, cy] = top;
    poly(
      ctx,
      [
        [cx - 5, cy],
        [cx + 5, cy],
        [cx + 7, cy - 16],
        [cx - 7, cy - 16],
      ],
      palette.red,
    );
    poly(
      ctx,
      [
        [cx - 5.5, cy - 6],
        [cx + 5.5, cy - 6],
        [cx + 6, cy - 10],
        [cx - 6, cy - 10],
      ],
      palette.cream,
    );
    oval(ctx, cx, cy - 16, 7, 2, palette.cream);
    stroke(
      ctx,
      [
        [cx + 1, cy - 16],
        [cx + 4, cy - 24],
      ],
      palette.cream,
      1.5,
    );
  }

  // A little sign above it all.
  const sign = at(prop.x + 0.5, prop.y + 0.5, kind === 2 ? 50 : 42);
  onPlane(ctx, sign, () =>
    signBoard(ctx, CART_KINDS[kind].toUpperCase(), 30, 9, {
      board: palette.board,
      edge: palette.woodDark,
      text: palette.ink,
    }),
  );
}

function ticketBooth(ctx: Ctx, prop: Prop, snow: number) {
  const x = prop.x + 0.15;
  const y = prop.y + 0.15;
  poly(ctx, rectPoints({ x: x + 0.2, y: y + 0.2, w: 0.7, h: 0.7 }), palette.shadow);
  box(ctx, x, y, 0.7, 0.7, 0, 26, palette.cream, palette.red, palette.redShade);
  // Ichimatsu checks on both walls we can see.
  onPatch(ctx, at(x, y + 0.7, 26), at(x + 0.7, y + 0.7, 26), at(x, y + 0.7, 0), 12, 26, () =>
    drawPattern(ctx, 'ichimatsu', 12, 26, 4, palette.red, palette.cream),
  );
  onPatch(ctx, at(x + 0.7, y + 0.7, 26), at(x + 0.7, y, 26), at(x + 0.7, y + 0.7, 0), 12, 26, () =>
    drawPattern(ctx, 'ichimatsu', 12, 26, 4, palette.redShade, palette.creamShade),
  );
  poly(
    ctx,
    [
      at(x + 0.15, y + 0.7, 10),
      at(x + 0.55, y + 0.7, 10),
      at(x + 0.55, y + 0.7, 20),
      at(x + 0.15, y + 0.7, 20),
    ],
    palette.opening,
  );
  // A seigaiha awning over the window.
  onPatch(
    ctx,
    at(x - 0.05, y + 0.7, 23),
    at(x + 0.75, y + 0.7, 23),
    at(x - 0.05, y + 0.95, 17),
    14,
    8,
    () => drawPattern(ctx, 'seigaiha', 14, 8, 4, palette.blue, palette.cream),
  );
  box(ctx, x - 0.05, y - 0.05, 0.8, 0.8, 26, 3, palette.blue, palette.blueShade, palette.blueShade);
  snowLid(ctx, x - 0.05, y - 0.05, 0.8, 0.8, 29, snow);
  onPlane(ctx, at(x + 0.35, y + 0.35, 38), () =>
    signBoard(ctx, 'TICKETS', 28, 9, { board: palette.gold, edge: palette.red, text: palette.red }),
  );
}

/**
 * A tall stone tōrō lantern: a base, a post, the fire box with its light
 * glowing through the windows, a wide roof and a jewel on top.
 */
function toro(ctx: Ctx, prop: Prop, t: number, snow: number) {
  const cx = prop.x + 0.5;
  const cy = prop.y + 0.5;
  const light = lanternFlicker(t, prop.x * 1.7, calm);
  const [gx, gy] = at(cx, cy);
  const alpha = ctx.globalAlpha;
  ctx.globalAlpha = alpha * Math.min(1, 0.8 + (light - 1) * 2);
  oval(ctx, gx, gy, ISO_RX * 1.2 * light, ISO_RY * 1.2 * light, palette.lanternGlow);
  ctx.globalAlpha = alpha;
  oval(ctx, gx + 3, gy + 1, 9, 3, palette.shadow);
  const block = (r: number, z: number, h: number) =>
    box(
      ctx,
      cx - r,
      cy - r,
      r * 2,
      r * 2,
      z,
      h,
      palette.stone,
      palette.stoneShade,
      palette.stoneDark,
    );
  block(0.34, 0, 5);
  block(0.24, 5, 4);
  block(0.11, 9, 16);
  block(0.3, 25, 4);
  // The fire box, lit from inside.
  block(0.22, 29, 11);
  const glowAt = at(cx, cy + 0.22, 34.5);
  lanternHalo(ctx, glowAt[0], glowAt[1], 1, light);
  poly(
    ctx,
    [
      at(cx - 0.12, cy + 0.22, 31),
      at(cx + 0.12, cy + 0.22, 31),
      at(cx + 0.12, cy + 0.22, 38),
      at(cx - 0.12, cy + 0.22, 38),
    ],
    palette.lanternLit,
  );
  poly(
    ctx,
    [
      at(cx + 0.22, cy + 0.12, 31),
      at(cx + 0.22, cy - 0.12, 31),
      at(cx + 0.22, cy - 0.12, 38),
      at(cx + 0.22, cy + 0.12, 38),
    ],
    palette.orange,
  );
  // The roof, wide and low, rising to a point.
  box(
    ctx,
    cx - 0.42,
    cy - 0.42,
    0.84,
    0.84,
    40,
    2,
    palette.stoneShade,
    palette.stoneShade,
    palette.stoneDark,
  );
  poly(
    ctx,
    [at(cx - 0.42, cy + 0.42, 42), at(cx + 0.42, cy + 0.42, 42), at(cx, cy, 50)],
    palette.stone,
  );
  poly(
    ctx,
    [at(cx + 0.42, cy + 0.42, 42), at(cx + 0.42, cy - 0.42, 42), at(cx, cy, 50)],
    palette.stoneShade,
  );
  if (snow > 0.02) {
    ctx.globalAlpha = alpha * Math.min(1, snow * 1.5);
    poly(
      ctx,
      [
        at(cx - 0.2, cy + 0.2, 46),
        at(cx + 0.2, cy + 0.2, 46),
        at(cx + 0.2, cy - 0.2, 46),
        at(cx, cy, 50),
      ],
      palette.snow,
    );
    ctx.globalAlpha = alpha;
  }
  const top = at(cx, cy, 50);
  oval(ctx, top[0], top[1] - 2.5, 2.4, 2.8, palette.stone);
  oval(ctx, top[0] - 0.6, top[1] - 3.2, 0.9, 1, palette.metal);
}

/** A lantern-lit Christmas tree: three tiers of pine, strung with little lanterns, a gold star on top. */
function christmasTree(ctx: Ctx, prop: Prop, t: number, snow: number) {
  const [x, y] = at(prop.x + 0.5, prop.y + 0.5);
  oval(ctx, x + 5, y + 2, 16, 6, palette.shadow);
  ctx.fillStyle = palette.woodDark;
  ctx.fillRect(x - 2.5, y - 10, 5, 10);
  const tiers = [
    { base: -8, top: -36, half: 17 },
    { base: -26, top: -52, half: 13 },
    { base: -42, top: -68, half: 9 },
  ];
  tiers.forEach(({ base, top, half }, n) => {
    poly(
      ctx,
      [
        [x, y + top],
        [x + half, y + base],
        [x - half, y + base],
      ],
      palette.pineDark,
    );
    poly(
      ctx,
      [
        [x, y + top],
        [x + half * 0.15, y + base],
        [x - half, y + base],
      ],
      palette.pine,
    );
    if (snow > 0.02) {
      const alpha = ctx.globalAlpha;
      ctx.globalAlpha = alpha * Math.min(1, snow * 1.5);
      poly(
        ctx,
        [
          [x, y + top],
          [x + half * 0.35, y + top + (base - top) * 0.35],
          [x - half * 0.35, y + top + (base - top) * 0.35],
        ],
        palette.snow,
      );
      ctx.globalAlpha = alpha;
    }
    // A string of little lanterns looping round each tier.
    const lights = [palette.lantern, palette.gold, palette.jade, palette.orange];
    for (let i = 0; i < 5; i++) {
      const s = (i + 0.5) / 5;
      const lx = x - half * 0.9 + s * half * 1.8;
      const ly = y + base - 3 - Math.sin(s * Math.PI) * 4;
      const light = lanternFlicker(t, n * 5 + i, calm);
      const alpha = ctx.globalAlpha;
      ctx.globalAlpha = alpha * Math.min(1, 0.7 + (light - 1) * 3);
      oval(ctx, lx, ly, 3.2 * light, 3.2 * light, palette.lanternGlow);
      ctx.globalAlpha = alpha;
      oval(ctx, lx, ly, 1.3, 1.6, lights[(i + n) % lights.length]);
    }
  });
  // The star.
  const sy = y - 72;
  ctx.fillStyle = palette.gold;
  ctx.beginPath();
  for (let k = 0; k < 10; k++) {
    const a = -Math.PI / 2 + (k / 10) * Math.PI * 2;
    const r = k % 2 === 0 ? 5 : 2.2;
    if (k === 0) ctx.moveTo(x + Math.cos(a) * r, sy + Math.sin(a) * r);
    else ctx.lineTo(x + Math.cos(a) * r, sy + Math.sin(a) * r);
  }
  ctx.closePath();
  ctx.fill();
  lanternHalo(ctx, x, sy, 0.8, lanternFlicker(t, 9, calm));
}

function bench(ctx: Ctx, prop: Prop, snow: number) {
  const x = prop.x + 0.12;
  const y = prop.y + 0.4;
  for (const lx of [x + 0.08, x + 0.68])
    box(ctx, lx, y + 0.05, 0.05, 0.2, 0, 6, palette.woodDark, palette.woodDark, palette.woodDark);
  box(ctx, x, y, 0.76, 0.26, 6, 2, palette.woodLight, palette.wood, palette.woodDark);
  snowLid(ctx, x, y + 0.04, 0.76, 0.22, 8, snow);
  box(ctx, x, y - 0.02, 0.76, 0.06, 8, 7, palette.woodLight, palette.wood, palette.woodDark);
}

function planter(ctx: Ctx, prop: Prop, snow: number) {
  const c = at(prop.x + 0.5, prop.y + 0.5);
  oval(ctx, c[0] + 3, c[1] + 1, 10, 4, palette.shadow);
  box(
    ctx,
    prop.x + 0.28,
    prop.y + 0.28,
    0.44,
    0.44,
    0,
    8,
    palette.creamShade,
    palette.cream,
    palette.creamShade,
  );
  oval(ctx, c[0] - 3, c[1] - 13, 5, 5, palette.hedge);
  oval(ctx, c[0] + 3, c[1] - 13, 5, 5, palette.hedgeDark);
  oval(ctx, c[0], c[1] - 17, 5, 5, palette.hedgeLight);
  if (snow > 0.02) {
    ctx.globalAlpha = Math.min(1, snow * 1.5);
    oval(ctx, c[0], c[1] - 20.5, 4.5, 2 + snow, palette.snow);
    oval(ctx, c[0] - 4, c[1] - 16.5, 3, 1.2 + snow * 0.6, palette.snow);
    ctx.globalAlpha = 1;
  }
}

function balloons(ctx: Ctx, prop: Prop, t: number) {
  const c = at(prop.x + 0.5, prop.y + 0.5);
  oval(ctx, c[0] + 2, c[1] + 1, 5, 2, palette.shadow);
  box(
    ctx,
    prop.x + 0.42,
    prop.y + 0.42,
    0.16,
    0.16,
    0,
    4,
    palette.blue,
    palette.blueShade,
    palette.blueShade,
  );
  for (let i = 0; i < 3; i++) {
    const bob = Math.sin(t * 1.8 + i + prop.x) * 1.5;
    const bx = c[0] - 6 + i * 6;
    const by = c[1] - 40 - (i === 1 ? 7 : 0) + bob;
    const color = palette.balloons[(i + prop.x) % palette.balloons.length];
    ctx.strokeStyle = palette.metalShade;
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(c[0], c[1] - 4);
    ctx.quadraticCurveTo(bx, by + 18, bx, by + 7);
    ctx.stroke();
    oval(ctx, bx, by, 5, 6.5, color);
    oval(ctx, bx - 1.8, by - 2.5, 1.4, 2, palette.shine);
    poly(
      ctx,
      [
        [bx - 1, by + 7],
        [bx + 1, by + 7],
        [bx, by + 6],
      ],
      color,
    );
  }
}

/** An iron brazier on three legs, its fire warming the ground round it. */
function brazier(ctx: Ctx, prop: Prop, t: number) {
  const [cx, cy] = at(prop.x + 0.5, prop.y + 0.5);
  const flicker = 1 + Math.sin(t * 7 + prop.x) * 0.04 + Math.sin(t * 13 + prop.y) * 0.03;
  oval(ctx, cx, cy, ISO_RX * 2 * flicker, ISO_RY * 2 * flicker, palette.warmth);
  oval(ctx, cx, cy, ISO_RX * flicker, ISO_RY * flicker, palette.warmthCore);
  oval(ctx, cx + 3, cy + 1, 7, 2.5, palette.shadow);
  const bowl = cy - 14;
  for (const [fx, fy] of [
    [cx - 6, cy],
    [cx + 6, cy],
    [cx + 1, cy + 3],
  ] as const)
    stroke(
      ctx,
      [
        [fx, fy],
        [cx + (fx - cx) * 0.4, bowl + 2],
      ],
      palette.iron,
      1.6,
    );
  ctx.fillStyle = palette.iron;
  ctx.beginPath();
  ctx.ellipse(cx, bowl, 8, 6, 0, 0, Math.PI);
  ctx.fill();
  oval(ctx, cx, bowl, 8, 3, palette.ironLight);
  oval(ctx, cx, bowl, 6.5, 2.2, palette.ember);

  // Three tongues of flame, each flickering on its own.
  for (let i = 0; i < 3; i++) {
    const fx = cx - 4 + i * 4;
    const h = (i === 1 ? 14 : 10) + Math.sin(t * 9 + i * 2.1 + prop.x) * 2.5;
    const sway = Math.sin(t * 6 + i * 1.7) * 1.5;
    for (const [width, height, color] of [
      [3.2, h, palette.fire],
      [1.8, h * 0.6, palette.fireCore],
    ] as const) {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(fx - width, bowl);
      ctx.quadraticCurveTo(fx - width, bowl - height * 0.6, fx + sway, bowl - height);
      ctx.quadraticCurveTo(fx + width, bowl - height * 0.6, fx + width, bowl);
      ctx.closePath();
      ctx.fill();
    }
  }
  oval(ctx, cx, bowl - 8, 14 * flicker, 12 * flicker, palette.warmth);
  // Embers drifting up out of the fire.
  for (let i = 0; i < 3; i++) {
    const rise = (t * 0.7 + i / 3 + prop.x * 0.13) % 1;
    ctx.globalAlpha = 1 - rise;
    oval(ctx, cx + Math.sin(t * 3 + i * 2) * 4, bowl - 12 - rise * 26, 0.9, 0.9, palette.ember);
  }
  ctx.globalAlpha = 1;
}

/** Whether people asked for reduced motion; then lanterns hold still and glow steadily. */
let calm = false;

/** Sets whether lanterns flicker and sway, or hold still for reduced motion. */
export function setCalmLanterns(value: boolean) {
  calm = value;
}

/**
 * A soft glow round a lantern's light, flickering gently with `light` (round
 * 1, from lanternFlicker).
 */
function lanternHalo(ctx: Ctx, x: number, y: number, size: number, light: number) {
  const alpha = ctx.globalAlpha;
  ctx.globalAlpha = alpha * Math.max(0, Math.min(1, 0.75 + (light - 1) * 2.5));
  oval(ctx, x, y, 10 * size * light, 10 * size * light, palette.lanternGlow);
  oval(ctx, x, y, 5.5 * size * light, 5.5 * size * light, palette.lanternGlowCore);
  ctx.globalAlpha = alpha;
}

/**
 * A chōchin, the round paper lantern, hanging from a point and glowing
 * softly. `phase` sets it swaying and flickering out of step with its
 * neighbours.
 */
function chochin(
  ctx: Ctx,
  x: number,
  y: number,
  size: number,
  t: number,
  phase: number,
  color: string,
) {
  const sway = calm ? 0 : Math.sin(t * 1.5 + phase) * 0.8 * size;
  const light = lanternFlicker(t, phase, calm);
  const cx = x + sway;
  const cy = y + 6 * size;
  stroke(
    ctx,
    [
      [x, y],
      [cx, cy - 4 * size],
    ],
    palette.lanternCap,
    0.6,
  );
  lanternHalo(ctx, cx, cy, size, light);
  oval(ctx, cx, cy, 3.2 * size, 4 * size, color);
  oval(ctx, cx - 0.6 * size, cy, 1.6 * size, 2.8 * size, palette.lanternLit);
  // Ribs of the paper.
  const alpha = ctx.globalAlpha;
  ctx.strokeStyle = palette.lanternCap;
  ctx.globalAlpha = alpha * 0.35;
  ctx.lineWidth = 0.4;
  ctx.beginPath();
  for (const k of [-0.5, 0, 0.5]) {
    ctx.moveTo(cx - 3.2 * size * Math.cos(k), cy + k * 4 * size);
    ctx.lineTo(cx + 3.2 * size * Math.cos(k), cy + k * 4 * size);
  }
  ctx.stroke();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = palette.lanternCap;
  ctx.fillRect(cx - 1.8 * size, cy - 4.6 * size, 3.6 * size, 1.4 * size);
  ctx.fillRect(cx - 1.8 * size, cy + 3.4 * size, 3.6 * size, 1.4 * size);
}

const LANTERN_COLORS = [palette.lantern, palette.orange, palette.cream] as const;
/** A few strings swap in Christmas red and green. */
const CHRISTMAS_COLORS = [palette.lantern, palette.jade] as const;

/** How high a billboard's sign stands, to the bottom of its board. */
const BILLBOARD_HEIGHT = 40;

/**
 * The billboard's sign, in plane-local pixels: the banner plus its purple frame.
 * The board keeps the banner image's shape, 4 by 1.
 */
const BILLBOARD_SIGN = { width: 144, height: 36, frame: 3 };

let banner: HTMLImageElement | undefined;

/** The AI DevCon banner, loaded the first time the billboard is drawn. */
function bannerImage(): HTMLImageElement {
  if (!banner) {
    banner = new Image();
    banner.src = bannerUrl;
  }
  return banner;
}

/** Where a billboard's posts stand, and the point its sign is centred on. */
function billboardFrame(prop: Prop) {
  const y = prop.y + 0.5;
  const left = prop.x + 0.35;
  const right = prop.x + prop.w - 0.35;
  return { y, left, right, centre: at((left + right) / 2, y, BILLBOARD_HEIGHT + 18) };
}

/**
 * The screen box a billboard covers, sign and posts, for clicks and fading.
 * The sign sits on a slanted plane (see onPlane), so its corners are mapped
 * with the same 0.894 and 0.447 factors.
 */
function billboardBounds(prop: Prop): Box {
  const { y, left, right, centre } = billboardFrame(prop);
  const halfWidth = BILLBOARD_SIGN.width / 2 + BILLBOARD_SIGN.frame;
  const halfHeight = BILLBOARD_SIGN.height / 2 + BILLBOARD_SIGN.frame;
  const feet = [at(left, y), at(right, y)];
  return {
    left: Math.min(centre[0] - 0.894 * halfWidth, ...feet.map((p) => p[0])),
    right: Math.max(centre[0] + 0.894 * halfWidth, ...feet.map((p) => p[0])),
    top: centre[1] - 0.447 * halfWidth - halfHeight,
    bottom: Math.max(centre[1] + 0.447 * halfWidth + halfHeight, ...feet.map((p) => p[1])),
  };
}

/** The AI DevCon billboard: the event banner, lit, on two posts. Clicking it opens the event page. */
function billboard(ctx: Ctx, prop: Prop, t: number) {
  const { y, left, right, centre } = billboardFrame(prop);
  poly(
    ctx,
    rectPoints({ x: prop.x + 0.3, y: prop.y + 0.4, w: prop.w - 0.4, h: 0.5 }),
    palette.shadow,
  );
  for (const px of [left, right]) {
    box(
      ctx,
      px - 0.07,
      y - 0.07,
      0.14,
      0.14,
      0,
      BILLBOARD_HEIGHT + 12,
      palette.woodLight,
      palette.wood,
      palette.woodDark,
    );
  }
  onPlane(ctx, centre, () => {
    const { width, height, frame } = BILLBOARD_SIGN;
    ctx.fillStyle = palette.purple;
    ctx.beginPath();
    ctx.roundRect(
      -width / 2 - frame,
      -height / 2 - frame,
      width + frame * 2,
      height + frame * 2,
      5,
    );
    ctx.fill();
    ctx.fillStyle = palette.ink;
    ctx.beginPath();
    ctx.roundRect(-width / 2, -height / 2, width, height, 3);
    ctx.fill();
    // Until the banner loads, the board stays plain.
    const image = bannerImage();
    if (image.complete && image.naturalWidth > 0) {
      ctx.save();
      ctx.clip();
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(image, -width / 2, -height / 2, width, height);
      ctx.restore();
    }
    for (let i = 0; i < 12; i++) {
      ctx.fillStyle = Math.sin(t * 4 - i * 0.7) > 0 ? palette.cream : palette.goldShade;
      ctx.beginPath();
      ctx.arc(-width / 2 + 4 + i * ((width - 8) / 11), -height / 2 - 1.5, 1.2, 0, Math.PI * 2);
      ctx.fill();
    }
  });
}

/** How high the top of a bunting pole is. */
const POLE_HEIGHT = 44;

/** The colours and pattern each festival banner on a pole can wear. */
const BANNERS = [
  { ground: palette.red, ink: palette.cream, kind: 'asanoha' },
  { ground: palette.blue, ink: palette.gold, kind: 'seigaiha' },
  { ground: palette.jade, ink: palette.cream, kind: 'kikko' },
  { ground: palette.pink, ink: palette.red, kind: 'ichimatsu' },
] as const;

function buntingPole(ctx: Ctx, prop: Prop) {
  const [x, y] = at(prop.x + 0.5, prop.y + 0.5);
  oval(ctx, x + 2, y + 1, 4, 1.6, palette.shadow);
  poly(
    ctx,
    [
      [x - 1.3, y],
      [x + 1.3, y],
      [x + 1.3, y - POLE_HEIGHT],
      [x - 1.3, y - POLE_HEIGHT],
    ],
    palette.cream,
  );
  for (let z = 4; z < POLE_HEIGHT; z += 8)
    poly(
      ctx,
      [
        [x - 1.3, y - z],
        [x + 1.3, y - z - 2],
        [x + 1.3, y - z - 5],
        [x - 1.3, y - z - 3],
      ],
      palette.red,
    );
  // A tall nobori banner down the pole, in a traditional pattern.
  const banner = BANNERS[(prop.x + prop.y) % BANNERS.length];
  onPlane(ctx, [x + 1.3, y - POLE_HEIGHT + 6], () => {
    ctx.fillStyle = palette.lanternCap;
    ctx.fillRect(0, -1, 10, 1.2);
    ctx.save();
    ctx.beginPath();
    ctx.rect(0.5, 0, 8, 24);
    ctx.clip();
    ctx.translate(0.5, 0);
    drawPattern(ctx, banner.kind, 8, 24, 4, banner.ground, banner.ink);
    ctx.restore();
    ctx.fillStyle = palette.gold;
    ctx.fillRect(0.5, 24, 8, 1.4);
  });
  knob(ctx, x, y - POLE_HEIGHT - 1);
}

/** Where a string of lanterns hangs from the top of each of its two poles. */
function stringEnds(a: Point, b: Point): [Pt, Pt] {
  return [at(a.x + 0.5, a.y + 0.5, POLE_HEIGHT - 2), at(b.x + 0.5, b.y + 0.5, POLE_HEIGHT - 2)];
}

/** The screen box a string of lanterns between two poles is drawn in, sag and glow included. */
export function buntingBounds(a: Point, b: Point): Box {
  const [p, q] = stringEnds(a, b);
  const sag = Math.hypot(q[0] - p[0], q[1] - p[1]) * 0.12;
  return {
    left: Math.min(p[0], q[0]) - 10,
    right: Math.max(p[0], q[0]) + 10,
    top: Math.min(p[1], q[1]) - 10,
    bottom: Math.max(p[1], q[1]) + sag + 20,
  };
}

/**
 * The `n`th string of chōchin lanterns, hung between the poles at `a` and `b`.
 * A few strings are Christmas red and green.
 */
export function drawBunting(ctx: Ctx, a: Point, b: Point, n: number, t: number) {
  const [p, q] = stringEnds(a, b);
  const sag = Math.hypot(q[0] - p[0], q[1] - p[1]) * 0.12;
  const points: Pt[] = [];
  const count = 10;
  for (let i = 0; i <= count; i++) {
    const s = i / count;
    points.push([lerp(p[0], q[0], s), lerp(p[1], q[1], s) + 4 * sag * s * (1 - s)]);
  }
  stroke(ctx, points, palette.woodDark, 0.6);
  const colors = isChristmasString(n) ? CHRISTMAS_COLORS : LANTERN_COLORS;
  for (let i = 1; i < count; i++) {
    const [x, y] = points[i];
    chochin(ctx, x, y, 1, t, n + i, colors[(i + n) % colors.length]);
  }
}

function ferrisWheel(ctx: Ctx, prop: Prop, t: number) {
  const cx = prop.x + prop.w / 2;
  const cy = prop.y + prop.h / 2;
  const radius = 60;
  const hubZ = 76;
  const spread = 0.28;
  const turn = t * 0.2;
  const cars = 10;
  const hubAt = (offset: number) => at(cx, cy + offset, hubZ);
  const onWheel = (offset: number, angle: number, r = radius): Pt => {
    const [hx, hy] = hubAt(offset);
    return [
      hx + Math.cos(angle) * r * 0.894,
      hy + Math.cos(angle) * r * 0.447 - Math.sin(angle) * r,
    ];
  };
  const ring = (offset: number, r: number, color: string, width: number) => {
    const points: Pt[] = [];
    for (let i = 0; i <= 48; i++) points.push(onWheel(offset, (i / 48) * Math.PI * 2, r));
    stroke(ctx, points, color, width);
  };
  const legs = (offset: number, color: string) => {
    stroke(ctx, [at(cx - 1.4, cy + offset), hubAt(offset), at(cx + 1.4, cy + offset)], color, 4.5);
  };

  const base = at(cx, cy);
  oval(ctx, base[0] + 10, base[1] + 4, 44, 14, palette.shadow);
  legs(-spread - 0.15, palette.creamShade);
  for (const side of [-spread, spread]) {
    if (side > 0) {
      // The cars hang between the two rims.
      for (let i = 0; i < cars; i++) {
        const angle = turn + (i / cars) * Math.PI * 2;
        const [gx, gy] = onWheel(0, angle);
        stroke(
          ctx,
          [
            [gx, gy],
            [gx, gy + 4],
          ],
          palette.metalShade,
          1,
        );
        ctx.fillStyle = palette.red;
        ctx.beginPath();
        ctx.roundRect(gx - 5, gy + 4, 10, 8, 2);
        ctx.fill();
        poly(
          ctx,
          [
            [gx - 6, gy + 4],
            [gx + 6, gy + 4],
            [gx + 4, gy + 1.5],
            [gx - 4, gy + 1.5],
          ],
          palette.gold,
        );
        poly(
          ctx,
          [
            [gx - 3.5, gy + 6],
            [gx + 3.5, gy + 6],
            [gx + 3.5, gy + 8.5],
            [gx - 3.5, gy + 8.5],
          ],
          palette.cream,
        );
      }
    }
    for (let i = 0; i < cars; i++) {
      const angle = turn + (i / cars) * Math.PI * 2;
      stroke(ctx, [hubAt(side), onWheel(side, angle)], palette.cream, 1.4);
    }
    ring(side, radius * 0.6, palette.gold, 4);
    ring(side, radius, side > 0 ? palette.blue : palette.blueShade, 4.5);
  }
  stroke(ctx, [hubAt(-spread), hubAt(spread)], palette.woodDark, 4);
  const hub = hubAt(spread);
  oval(ctx, hub[0], hub[1], 7, 7, palette.wood);
  oval(ctx, hub[0], hub[1], 3.5, 3.5, palette.woodDark);
  legs(spread + 0.15, palette.cream);
  box(ctx, cx - 0.6, cy - 0.5, 1.2, 1, 0, 4, palette.creamShade, palette.cream, palette.creamShade);
}

// ── Booths ────────────────────────────────────────────────────────────────

const BOOTH_SCHEMES = [
  {
    wall: palette.gold,
    wallShade: palette.goldShade,
    awning: [palette.blue, palette.gold],
    awningShade: [palette.blueShade, palette.goldShade],
    pattern: 'asanoha',
  },
  {
    wall: palette.cream,
    wallShade: palette.creamShade,
    awning: [palette.red, palette.cream],
    awningShade: [palette.redShade, palette.creamShade],
    pattern: 'seigaiha',
  },
  {
    wall: palette.jade,
    wallShade: palette.jadeShade,
    awning: [palette.pink, palette.cream],
    awningShade: [palette.pinkShade, palette.creamShade],
    pattern: 'ichimatsu',
  },
  {
    wall: palette.pink,
    wallShade: palette.pinkShade,
    awning: [palette.red, palette.gold],
    awningShade: [palette.redShade, palette.goldShade],
    pattern: 'kikko',
  },
] as const;
const CLOSED_SCHEME = {
  wall: palette.closed,
  wallShade: palette.closedShade,
  awning: [palette.closed, palette.metal],
  awningShade: [palette.closedShade, palette.metalShade],
  pattern: 'ichimatsu',
} as const;

const BOOTH_WALL = 34;
/** How far above a booth's footprint its sign hangs. */
export const BOOTH_SIGN_HEIGHT = BOOTH_WALL + 22;

function target(ctx: Ctx, r: number) {
  const rings = [palette.red, palette.cream, palette.red, palette.cream];
  rings.forEach((color, i) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(0, 0, r * (1 - i / rings.length), 0, Math.PI * 2);
    ctx.fill();
  });
}

function booth(ctx: Ctx, slot: BoothSlot, name: string, t: number, glow: boolean, snow: number) {
  const open = slot.gameId !== undefined;
  const scheme = open ? BOOTH_SCHEMES[slot.index % BOOTH_SCHEMES.length] : CLOSED_SCHEME;
  const x0 = slot.x + 0.15;
  const y0 = slot.y + 0.15;
  const s = 1.7;
  const x1 = x0 + s;
  const y1 = y0 + s;
  const wall = BOOTH_WALL;

  poly(ctx, rectPoints({ x: x0 + 0.35, y: y0 + 0.35, w: s, h: s }), palette.shadow);
  // The fourth corner's lantern, mostly hidden behind the booth.
  const back = at(x0 - 0.06, y0 - 0.06, wall);
  chochin(ctx, back[0], back[1], 0.8, t, slot.index * 3 + 3, palette.lantern);
  box(ctx, x0, y0, s, s, 0, wall, scheme.wall, scheme.wall, scheme.wallShade);

  // A window and counter on both faces we can see.
  const windows = [
    { a: { x: x0 + 0.15, y: y1 }, b: { x: x1 - 0.15, y: y1 }, out: { x: 0, y: 1 } },
    { a: { x: x1, y: y1 - 0.15 }, b: { x: x1, y: y0 + 0.15 }, out: { x: 1, y: 0 } },
  ];
  windows.forEach(({ a, b, out }, side) => {
    poly(
      ctx,
      [at(a.x, a.y, 9), at(b.x, b.y, 9), at(b.x, b.y, wall - 7), at(a.x, a.y, wall - 7)],
      palette.opening,
    );
    if (open) {
      for (let i = 0; i < 4; i++) {
        const p = at(lerp(a.x, b.x, (i + 0.5) / 4), lerp(a.y, b.y, (i + 0.5) / 4), 13);
        const hop = Math.sin(t * 2 + i + slot.index + side) > 0.9 ? 1.5 : 0;
        const color = palette.balloons[(i + side + slot.index) % palette.balloons.length];
        oval(ctx, p[0], p[1] - hop, 2.6, 2.6, color);
        oval(ctx, p[0] - 1.6, p[1] - 2.4 - hop, 1, 1, color);
        oval(ctx, p[0] + 1.6, p[1] - 2.4 - hop, 1, 1, color);
      }
    } else {
      // Shutters down.
      for (let i = 0; i < 4; i++) {
        const z = 9 + i * 3;
        poly(
          ctx,
          [at(a.x, a.y, z), at(b.x, b.y, z), at(b.x, b.y, z + 2.2), at(a.x, a.y, z + 2.2)],
          palette.metalShade,
        );
      }
    }
    const lip = 0.14;
    const aOut = { x: a.x + out.x * lip, y: a.y + out.y * lip };
    const bOut = { x: b.x + out.x * lip, y: b.y + out.y * lip };
    poly(
      ctx,
      [at(a.x, a.y, 9), at(b.x, b.y, 9), at(bOut.x, bOut.y, 9), at(aOut.x, aOut.y, 9)],
      palette.woodLight,
    );
    poly(
      ctx,
      [at(aOut.x, aOut.y, 9), at(bOut.x, bOut.y, 9), at(bOut.x, bOut.y, 7), at(aOut.x, aOut.y, 7)],
      palette.woodDark,
    );
  });

  box(
    ctx,
    x0 - 0.06,
    y0 - 0.06,
    s + 0.12,
    s + 0.12,
    wall,
    3,
    scheme.wall,
    scheme.wallShade,
    scheme.wallShade,
  );
  snowLid(ctx, x0 - 0.06, y0 - 0.06, s + 0.12, s + 0.12, wall + 3, snow);

  // Awnings over each window, in a traditional pattern.
  const reach = open ? 0.42 : 0.12;
  const strips = 8;
  const awningCell = 6;
  onPatch(
    ctx,
    at(x1 + 0.06, y1 + 0.06, wall),
    at(x1 + 0.06, y0 - 0.06, wall),
    at(x1 + 0.06 + reach, y1 + 0.06, wall - 8),
    32,
    12,
    () =>
      drawPattern(
        ctx,
        scheme.pattern,
        32,
        12,
        awningCell,
        scheme.awningShade[0],
        scheme.awningShade[1],
      ),
  );
  scallops(
    ctx,
    { x: x1 + 0.06 + reach, y: y1 + 0.06 },
    { x: x1 + 0.06 + reach, y: y0 - 0.06 },
    wall - 8,
    strips,
    2.5,
    scheme.awningShade,
  );
  onPatch(
    ctx,
    at(x0 - 0.06, y1 + 0.06, wall),
    at(x1 + 0.06, y1 + 0.06, wall),
    at(x0 - 0.06, y1 + 0.06 + reach, wall - 8),
    32,
    12,
    () => drawPattern(ctx, scheme.pattern, 32, 12, awningCell, scheme.awning[0], scheme.awning[1]),
  );
  scallops(
    ctx,
    { x: x0 - 0.06, y: y1 + 0.06 + reach },
    { x: x1 + 0.06, y: y1 + 0.06 + reach },
    wall - 8,
    strips,
    2.5,
    scheme.awning,
  );

  // A chōchin hanging at each of the three front corners.
  const corners: Pt[] = [
    at(x0 - 0.06, y1 + 0.06 + reach, wall - 8),
    at(x1 + 0.06 + reach * 0.7, y1 + 0.06 + reach * 0.7, wall - 5),
    at(x1 + 0.06 + reach, y0 - 0.06, wall - 8),
  ];
  corners.forEach(([cx, cy], i) =>
    chochin(ctx, cx, cy, 0.8, t, slot.index * 3 + i, i === 1 ? palette.orange : palette.lantern),
  );

  // The sign on the roof, with the game's name on it.
  const signAt = at(x0 + s / 2, y0 + s / 2, BOOTH_SIGN_HEIGHT - 6);
  onPlane(ctx, signAt, () => {
    ctx.fillStyle = palette.woodDark;
    ctx.fillRect(-20, 2, 2, 12);
    ctx.fillRect(18, 2, 2, 12);
    if (open) {
      ctx.save();
      ctx.translate(0, -18);
      target(ctx, 9);
      ctx.restore();
    }
    signBoard(
      ctx,
      name,
      60,
      16,
      open
        ? { board: palette.cream, edge: palette.red, text: palette.red }
        : { board: palette.metal, edge: palette.closedShade, text: palette.closedShade },
      glow,
    );
    if (open) {
      for (let i = 0; i < 8; i++) {
        ctx.fillStyle = Math.sin(t * 5 + i * 1.3) > -0.2 ? palette.gold : palette.goldShade;
        ctx.beginPath();
        ctx.arc(-28 + i * (56 / 7), -10, 1.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  });
}

// ── Bounds, for clicks and for fading things in front of the player ───────

export interface Box {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

/** The screen box a booth and its sign are drawn in. */
export function boothBounds(slot: BoothSlot): Box {
  const c = toScreen(slot.x + 1, slot.y + 1);
  return { left: c.x - 32, right: c.x + 32, top: c.y - BOOTH_SIGN_HEIGHT - 30, bottom: c.y + 18 };
}

const PROP_HEIGHTS: Record<Prop['kind'], number> = {
  'big-top': 100,
  'round-tent': 80,
  'peaked-tent': 56,
  'ferris-wheel': 150,
  carousel: 86,
  wagon: 38,
  cart: 50,
  'ticket-booth': 46,
  bench: 16,
  planter: 22,
  balloons: 52,
  'bunting-pole': POLE_HEIGHT + 4,
  billboard: BILLBOARD_HEIGHT + 40,
  brazier: 44,
  toro: 56,
  'christmas-tree': 80,
};

/** Roughly the screen box a prop is drawn in. */
export function propBounds(prop: Prop): Box {
  if (prop.kind === 'billboard') return billboardBounds(prop);
  const c = toScreen(prop.x + prop.w / 2, prop.y + prop.h / 2);
  const half = ((prop.w + prop.h) * 16) / 2;
  const footprint = ((prop.w + prop.h) * 8) / 2;
  return {
    left: c.x - half,
    right: c.x + half,
    top: c.y - footprint - PROP_HEIGHTS[prop.kind],
    bottom: c.y + footprint,
  };
}

// ── People ────────────────────────────────────────────────────────────────

/** What someone wears to a winter festival: a kimono and obi, a scarf, and sometimes a haori jacket. */
export interface Look {
  skin: string;
  hair: string;
  kimono: string;
  obi: string;
  scarf: string;
  haori?: string;
  cap?: string;
}

export function visitorLook(n: number): Look {
  return {
    skin: palette.skins[n % palette.skins.length],
    hair: palette.hairs[(n * 3 + 1) % palette.hairs.length],
    kimono: palette.kimonos[(n * 2 + 1) % palette.kimonos.length],
    obi: palette.obis[n % palette.obis.length],
    scarf: palette.scarves[(n * 3 + 2) % palette.scarves.length],
    // Two in three wear a haori over their kimono.
    haori: n % 3 === 2 ? undefined : palette.haoris[n % palette.haoris.length],
  };
}

export const PLAYER_LOOK: Look = {
  skin: palette.skins[0],
  hair: palette.hairs[2],
  kimono: palette.red,
  obi: palette.gold,
  scarf: palette.cream,
  haori: palette.haoris[0],
  cap: palette.gold,
};

/**
 * A paper cup of something hot in the walker's hand, with wisps of steam
 * rising off it. With `still`, the steam hangs where it is.
 */
function steamingCup(ctx: Ctx, x: number, y: number, t: number, still: boolean) {
  ctx.fillStyle = palette.cream;
  ctx.beginPath();
  ctx.moveTo(x - 1.8, y - 4.5);
  ctx.lineTo(x + 1.8, y - 4.5);
  ctx.lineTo(x + 1.3, y);
  ctx.lineTo(x - 1.3, y);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = palette.red;
  ctx.fillRect(x - 1.6, y - 3, 3.2, 1.3);
  ctx.lineCap = 'round';
  ctx.strokeStyle = palette.steam;
  ctx.lineWidth = 0.8;
  for (let i = 0; i < 3; i++) {
    // Each wisp rises, sways and fades, one after another.
    const age = still ? (i + 0.5) / 3 : (t * 0.7 + i / 3) % 1;
    const sx = x - 1 + i;
    const sy = y - 6 - age * 8;
    ctx.globalAlpha = 1 - age;
    ctx.beginPath();
    ctx.moveTo(sx, sy + 2.5);
    ctx.quadraticCurveTo(sx + Math.sin(age * 6 + i) * 1.6, sy + 1.2, sx, sy);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

export function drawWalker(
  ctx: Ctx,
  walker: Walker,
  look: Look,
  player = false,
  t = 0,
  /** A steaming cup in hand; `still` keeps its steam from moving. */
  cup?: { still: boolean },
) {
  const p = toScreen(walker.x, walker.y);
  const swing = walker.walking ? Math.sin(walker.stride * Math.PI * 2.2) : 0;
  const dir = walker.flipped ? -1 : 1;
  person(ctx, p.x, p.y, look, {
    swing,
    back: walker.facing === 'back',
    dir,
    player,
    t,
  });
  if (cup) steamingCup(ctx, p.x + dir * (5.2 + swing), p.y - 7.2, t, cup.still);
}

// ── Snow clearers ─────────────────────────────────────────────────────────

/** What a snow clearer wears: a happi coat over their kimono, a scarf and a knitted hat. */
export function shovellerLook(n: number): Look {
  return {
    skin: palette.skins[(n * 2 + 3) % palette.skins.length],
    hair: palette.hairs[(n + 1) % palette.hairs.length],
    kimono: palette.kimonos[(n + 2) % palette.kimonos.length],
    obi: palette.obis[(n + 3) % palette.obis.length],
    scarf: palette.scarves[(n * 2) % palette.scarves.length],
    haori: palette.happis[n % palette.happis.length],
  };
}

/**
 * A shoveller in a knitted hat with a snow shovel. While they work the shovel
 * digs and lifts with each swing; with `still`, it rests on the ground.
 */
export function drawShoveller(ctx: Ctx, shoveller: Shoveller, look: Look, still: boolean) {
  drawWalker(ctx, shoveller, look);
  const p = toScreen(shoveller.x, shoveller.y);
  const dir = shoveller.flipped ? -1 : 1;
  // The knitted hat, with a bobble on top.
  const hat = palette.knitHats[shoveller.look % palette.knitHats.length];
  ctx.fillStyle = hat;
  ctx.beginPath();
  ctx.arc(p.x, p.y - 22, 4.4, Math.PI, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(p.x - 4.4, p.y - 22.5, 8.8, 1.6);
  oval(ctx, p.x, p.y - 27, 1.6, 1.6, palette.bobble);
  // The shovel, from the hands down to the blade.
  const working = shoveller.work > 0 && !shoveller.walking;
  const swing = working && !still ? 1 - shoveller.stroke / SHOVEL_STROKE : 0;
  const lift = working ? Math.max(0, Math.sin(swing * Math.PI)) * 7 : 3;
  const hand: Pt = [p.x + dir * 5, p.y - 9];
  const blade: Pt = [p.x + dir * 9, p.y - 1 - lift];
  stroke(ctx, [hand, blade], palette.wood, 1.2);
  poly(
    ctx,
    [
      [blade[0] - 2.2, blade[1] - 0.6],
      [blade[0] + 2.2, blade[1] - 0.6],
      [blade[0] + 2.6, blade[1] + 1.8],
      [blade[0] - 2.6, blade[1] + 1.8],
    ],
    palette.metal,
  );
  if (lift > 2) oval(ctx, blade[0], blade[1] - 0.6, 2, 1, palette.snow);
}

/**
 * The little snowplough: an orange machine with a cab, a blade on the front
 * and a lantern on top.
 */
export function drawPlough(ctx: Ctx, plough: Plough, t: number) {
  const next = plough.path[0];
  const dx = next ? next.x - plough.x : 1;
  const dy = next ? next.y - plough.y : 0;
  // It drives along the paths, so its blade faces the nearest tile direction.
  const [hx, hy] = Math.abs(dx) >= Math.abs(dy) ? [Math.sign(dx) || 1, 0] : [0, Math.sign(dy)];
  const { x, y } = plough;
  const [sx, sy] = at(x, y);
  oval(ctx, sx + 2, sy + 1, 14, 6, palette.shadow);
  const bladeBox = () => {
    const bx = hx !== 0 ? x + hx * 0.5 - (hx > 0 ? 0 : 0.12) : x - 0.5;
    const by = hy !== 0 ? y + hy * 0.5 - (hy > 0 ? 0 : 0.12) : y - 0.5;
    const bw = hx !== 0 ? 0.12 : 1;
    const bd = hy !== 0 ? 0.12 : 1;
    box(ctx, bx, by, bw, bd, 0, 7, palette.metal, palette.metalShade, palette.metalShade);
  };
  // Heading away from the viewer, the blade is behind the body.
  const bladeBehind = hx < 0 || hy < 0;
  if (bladeBehind) bladeBox();
  box(ctx, x - 0.38, y - 0.38, 0.76, 0.76, 0, 4, palette.iron, palette.iron, palette.ironLight);
  box(
    ctx,
    x - 0.34,
    y - 0.34,
    0.68,
    0.68,
    4,
    8,
    palette.orange,
    palette.orange,
    palette.orangeShade,
  );
  // The cab, set back from the blade.
  const cx = x - hx * 0.12 - 0.2;
  const cy = y - hy * 0.12 - 0.2;
  box(ctx, cx, cy, 0.4, 0.4, 12, 9, palette.orange, palette.glass, palette.glassShade);
  box(
    ctx,
    cx - 0.04,
    cy - 0.04,
    0.48,
    0.48,
    21,
    1.5,
    palette.orangeShade,
    palette.ink,
    palette.ink,
  );
  if (!bladeBehind) bladeBox();
  // The lantern on its roof.
  const [lx, ly] = at(cx + 0.2, cy + 0.2, 23);
  stroke(
    ctx,
    [
      [lx, ly],
      [lx, ly - 3],
    ],
    palette.lanternCap,
    0.8,
  );
  const light = lanternFlicker(t, plough.route.length, calm);
  lanternHalo(ctx, lx, ly - 6, 0.8, light);
  oval(ctx, lx, ly - 6, 2.4, 3, palette.lantern);
  oval(ctx, lx - 0.4, ly - 6, 1.2, 2, palette.lanternLit);
}

/** Puffs of snow thrown off a shovel or a plough's blade, fading as they settle. */
export function drawPuff(ctx: Ctx, puff: Puff) {
  const [x, y] = at(puff.x, puff.y, puff.z);
  ctx.globalAlpha = Math.max(0, 1 - puff.age / PUFF_LIFE);
  oval(ctx, x, y, 1.8, 1.4, palette.snow);
  ctx.globalAlpha = 1;
}

// ── The gate ──────────────────────────────────────────────────────────────

const ARCH_HEIGHT = 58;
const ARCH_LEFT = -0.45;
const ARCH_RIGHT = 2.2;

export function archBounds(map: MidwayMap): Box {
  const y = map.height - 1;
  const left = toScreen(map.avenueX + ARCH_LEFT - 0.6, y + 0.3);
  const right = toScreen(map.avenueX + ARCH_RIGHT + 0.8, y - 0.3);
  return { left: left.x, right: right.x, top: right.y - ARCH_HEIGHT - 50, bottom: left.y };
}

/**
 * A vermilion torii over the entrance: two pillars, the nuki tie beam, the
 * kasagi lintel curving up at its ends, the carnival's name on a plaque
 * between them, and chōchin hanging from the beam.
 */
export function drawArch(ctx: Ctx, map: MidwayMap, t: number) {
  const y = map.height - 0.75;
  const left = map.avenueX + ARCH_LEFT;
  const right = map.avenueX + ARCH_RIGHT;
  for (const px of [left, right]) {
    box(
      ctx,
      px,
      y - 0.15,
      0.26,
      0.26,
      0,
      ARCH_HEIGHT + 12,
      palette.red,
      palette.red,
      palette.redShade,
    );
    // The black footing round the bottom of each pillar.
    box(
      ctx,
      px - 0.04,
      y - 0.19,
      0.34,
      0.34,
      0,
      6,
      palette.lanternCap,
      palette.lanternCap,
      palette.ink,
    );
  }
  const centre = at((left + right + 0.26) / 2, y, ARCH_HEIGHT + 2);
  onPlane(ctx, centre, () => {
    // The nuki, the tie beam running through both pillars.
    ctx.fillStyle = palette.red;
    ctx.fillRect(-31, 6, 62, 4);
    ctx.fillStyle = palette.redShade;
    ctx.fillRect(-31, 9, 62, 1);
    // The shimaki and the kasagi above it, black along the top.
    ctx.fillStyle = palette.red;
    ctx.fillRect(-31, -16.5, 62, 4);
    ctx.beginPath();
    ctx.moveTo(-38, -25);
    ctx.quadraticCurveTo(0, -17, 38, -25);
    ctx.lineTo(35, -20);
    ctx.quadraticCurveTo(0, -12, -35, -20);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = palette.lanternCap;
    ctx.lineWidth = 2.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-38, -25.5);
    ctx.quadraticCurveTo(0, -17.5, 38, -25.5);
    ctx.stroke();
    ctx.lineCap = 'butt';

    // The plaque, with the carnival's name on two lines.
    ctx.fillStyle = palette.lanternCap;
    ctx.beginPath();
    ctx.roundRect(-22, -13, 44, 19, 2);
    ctx.fill();
    ctx.fillStyle = palette.ink;
    ctx.beginPath();
    ctx.roundRect(-20.5, -11.5, 41, 16, 1.5);
    ctx.fill();
    ctx.strokeStyle = palette.gold;
    ctx.lineWidth = 0.8;
    ctx.stroke();
    ctx.font = canvasFont('small', 'bold');
    ctx.fillStyle = palette.gold;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ['TESSL', 'CARNIVAL'].forEach((line, i) => {
      const fit = Math.min(6.5 / theme.font.small, 36 / ctx.measureText(line).width);
      ctx.save();
      ctx.translate(0, -7.5 + i * 7.5);
      ctx.scale(fit, fit);
      ctx.fillText(line, 0, 1);
      ctx.restore();
    });

    // A big chōchin hanging from the middle of the beam, and one by each pillar.
    chochin(ctx, 0, 10, 1.8, t, 0, palette.lantern);
    chochin(ctx, -28, 10, 1.1, t, 2, palette.orange);
    chochin(ctx, 28, 10, 1.1, t, 4, palette.orange);
  });
}

// ── The sky ───────────────────────────────────────────────────────────────

/**
 * The night sky, in CSS pixels: deep indigo overhead, through violet, to the
 * warm orange glow of the market's lanterns along the horizon.
 */
export function drawSky(ctx: Ctx, width: number, horizon: number, zoom: number, sunX: number) {
  const sky = ctx.createLinearGradient(0, horizon - 260 * zoom, 0, horizon);
  sky.addColorStop(0, palette.skyHigh);
  sky.addColorStop(0.45, palette.skyMid);
  sky.addColorStop(0.8, palette.sky);
  sky.addColorStop(1, palette.horizonGlow);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, Math.max(0, horizon + 2));
  const radius = 140 * zoom;
  const sun = ctx.createRadialGradient(sunX, horizon, 0, sunX, horizon, radius);
  sun.addColorStop(0, palette.sun);
  sun.addColorStop(1, palette.sunHalo);
  ctx.fillStyle = sun;
  ctx.fillRect(sunX - radius, horizon - radius, radius * 2, radius + 2);
}

/** A faint wash of light over the whole scene, warm lantern light above and night indigo below. */
export function drawDawnLight(ctx: Ctx, width: number, height: number) {
  const light = ctx.createLinearGradient(0, 0, 0, height);
  light.addColorStop(0, palette.dawnTop);
  light.addColorStop(1, palette.dawnBottom);
  ctx.fillStyle = light;
  ctx.fillRect(0, 0, width, height);
}

/**
 * The first `count` snowflakes falling across the view, in CSS pixels. Each
 * size is one fill.
 */
export function drawSnowfall(
  ctx: Ctx,
  flakes: readonly Flake[],
  width: number,
  height: number,
  t: number,
  count = flakes.length,
) {
  ctx.fillStyle = palette.snowFlake;
  for (const size of [1, 2, 3]) {
    ctx.beginPath();
    for (let i = 0; i < count && i < flakes.length; i++) {
      const flake = flakes[i];
      if (flake.size !== size) continue;
      const x = flake.x * width + Math.sin(t * 1.3 + flake.phase) * 6;
      const y = flake.y * height;
      ctx.moveTo(x + size, y);
      ctx.arc(x, y, size, 0, Math.PI * 2);
    }
    ctx.fill();
  }
}

/** A white haze over the view while a blizzard blows, `strength` from 0 to 1. */
export function drawBlizzard(ctx: Ctx, width: number, height: number, strength: number) {
  if (strength <= 0) return;
  ctx.globalAlpha = strength;
  ctx.fillStyle = palette.blizzard;
  ctx.fillRect(0, 0, width, height);
  ctx.globalAlpha = 1;
}

/**
 * Fireworks in the sky, in CSS pixels. `sky` is how far down the view the sky
 * reaches. Shells climb with a faint tail; each spark leaves a trail behind it
 * as it flies, longer for kiku and willow shells.
 */
export function drawFireworks(ctx: Ctx, fireworks: Fireworks, width: number, sky: number) {
  ctx.lineCap = 'round';
  ctx.lineWidth = 1.5;
  for (const shell of fireworks.shells) {
    const height = shellHeight(shell);
    if (height === undefined) continue;
    const x = shell.x * width;
    const y = height * sky;
    // The tail fades as the shell slows near the top of its climb.
    ctx.globalAlpha = 0.6 * (1 - shell.age / RISE) + 0.2;
    ctx.strokeStyle = shell.color;
    ctx.beginPath();
    ctx.moveTo(x, y + sky * 0.08);
    ctx.lineTo(x, y);
    ctx.stroke();
  }
  ctx.lineWidth = 2;
  for (const spark of fireworks.sparks) {
    const glow = sparkGlow(spark);
    if (glow === 0) continue;
    const x = spark.x * width + spark.dx * sky;
    const y = (spark.y + spark.dy) * sky;
    ctx.globalAlpha = glow;
    ctx.strokeStyle = sparkColor(spark);
    ctx.beginPath();
    ctx.moveTo(x - spark.vx * sky * spark.trail, y - spark.vy * sky * spark.trail);
    ctx.lineTo(x, y);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  ctx.lineCap = 'butt';
}

/** The countdown to the next fireworks, at the top of the view, in CSS pixels. */
export function drawCountdown(ctx: Ctx, seconds: number, width: number) {
  const { colors, radius } = theme;
  const text = `Fireworks in ${seconds}s`;
  ctx.font = canvasFont('body', 'bold');
  const w = ctx.measureText(text).width + 28;
  const h = theme.font.body + 16;
  const x = width / 2;
  const y = 16 + h / 2;
  ctx.fillStyle = colors.background;
  ctx.strokeStyle = colors.accent;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(x - w / 2, y - h / 2, w, h, Math.min(radius, h / 2));
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = seconds <= 5 ? colors.accent : colors.text;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x, y + 1);
}

export interface Cloud {
  x: number;
  y: number;
  size: number;
  speed: number;
}

export function drawCloud(ctx: Ctx, x: number, y: number, size: number) {
  ctx.fillStyle = palette.cloud;
  ctx.beginPath();
  ctx.roundRect(x - 30 * size, y - 8 * size, 60 * size, 12 * size, 6 * size);
  ctx.arc(x - 14 * size, y - 8 * size, 11 * size, 0, Math.PI * 2);
  ctx.arc(x + 4 * size, y - 13 * size, 15 * size, 0, Math.PI * 2);
  ctx.arc(x + 20 * size, y - 6 * size, 9 * size, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = palette.cloudShade;
  ctx.beginPath();
  ctx.roundRect(x - 30 * size, y, 60 * size, 4 * size, 2 * size);
  ctx.fill();
}

export interface Floater {
  x: number;
  y: number;
  age: number;
  color: string;
}

/** Balloons someone let go of, drifting up into the sky. */
export function drawFloaters(ctx: Ctx, floaters: readonly Floater[]) {
  for (const f of floaters) {
    ctx.globalAlpha = Math.max(0, Math.min(1, 6 - f.age));
    const sway = Math.sin(f.age * 2) * 3;
    ctx.strokeStyle = palette.metalShade;
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(f.x + sway, f.y + 7);
    ctx.quadraticCurveTo(f.x + sway - 3, f.y + 13, f.x + sway, f.y + 18);
    ctx.stroke();
    oval(ctx, f.x + sway, f.y, 5, 6.5, f.color);
    oval(ctx, f.x + sway - 1.8, f.y - 2.5, 1.4, 2, palette.shine);
  }
  ctx.globalAlpha = 1;
}

// ── Everything else ───────────────────────────────────────────────────────

/** Draws a prop, with `snow` (0 to 1) settled on its roof. */
export function drawProp(ctx: Ctx, prop: Prop, t: number, snow = 0) {
  switch (prop.kind) {
    case 'big-top':
      return bigTop(ctx, prop, t, snow);
    case 'round-tent': {
      const colors = TENT_COLORS[prop.variant % TENT_COLORS.length];
      return roundTent(
        ctx,
        prop.x + prop.w / 2,
        prop.y + prop.h / 2,
        1.55,
        30,
        34,
        colors,
        t,
        prop.variant % 2 ? palette.blue : palette.gold,
        snow,
      );
    }
    case 'peaked-tent':
      return peakedTent(ctx, prop, t, snow);
    case 'ferris-wheel':
      return ferrisWheel(ctx, prop, t);
    case 'carousel':
      return carousel(ctx, prop, t, snow);
    case 'wagon':
      return wagon(ctx, prop, snow);
    case 'cart':
      return cart(ctx, prop, t);
    case 'ticket-booth':
      return ticketBooth(ctx, prop, snow);
    case 'bench':
      return bench(ctx, prop, snow);
    case 'planter':
      return planter(ctx, prop, snow);
    case 'balloons':
      return balloons(ctx, prop, t);
    case 'bunting-pole':
      return buntingPole(ctx, prop);
    case 'billboard':
      return billboard(ctx, prop, t);
    case 'brazier':
      return brazier(ctx, prop, t);
    case 'toro':
      return toro(ctx, prop, t, snow);
    case 'christmas-tree':
      return christmasTree(ctx, prop, t, snow);
  }
}

/** Draws a booth, with `snow` (0 to 1) settled on its roof. */
export function drawBooth(
  ctx: Ctx,
  slot: BoothSlot,
  name: string,
  t: number,
  glow: boolean,
  snow = 0,
) {
  booth(ctx, slot, name, t, glow, snow);
}

/** A rounded callout with a line of text, pointing down at a screen point. */
export function label(ctx: Ctx, text: string, x: number, y: number) {
  const { colors, radius } = theme;
  ctx.font = canvasFont('small', 'bold');
  const width = ctx.measureText(text).width + 22;
  const height = theme.font.small + 14;
  ctx.fillStyle = colors.background;
  ctx.strokeStyle = colors.accent;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(x - width / 2, y - height / 2, width, height, Math.min(radius, height / 2));
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x - 6, y + height / 2);
  ctx.lineTo(x + 6, y + height / 2);
  ctx.lineTo(x, y + height / 2 + 7);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = colors.accent;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x, y + 1);
}
