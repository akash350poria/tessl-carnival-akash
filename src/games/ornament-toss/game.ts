import { canvasFont, recordScore, theme, type CarnivalGame } from '../../carnival';

const { width: WIDTH, height: HEIGHT } = theme.canvas;

export const RINGS_PER_ROUND = 8;
/** Where every ring is thrown from: the player's hand at the front of the booth. */
export const THROWER = { x: WIDTH / 2, y: HEIGHT - 30 } as const;
/** Pixels per second squared, pulling a ring back down. */
export const GRAVITY = 600;
/** How close, in pixels, a falling ring must pass to a peg to hook on it. */
export const CATCH_RADIUS = 14;
/** The ground line: a ring that falls this far has landed in the snow. */
export const SNOW_Y = HEIGHT - 60;
export const MIN_SPEED = 300;
export const MAX_SPEED = 760;
/** Furthest a throw can lean from straight up, in degrees. */
export const MAX_ANGLE = 60;
/** Throw speed, in px/s, for each pixel the player drags back. */
export const DRAG_POWER = 5;
/** A drag shorter than this, in pixels, throws nothing. */
const MIN_DRAG = 10;
/** Longest physics sub-step, so a fast ring can't skip over a peg. */
const MAX_SUBSTEP = 1 / 240;

const TREE = { x: WIDTH / 2, top: 70, base: SNOW_Y - 30, halfWidth: 260 } as const;

export type Tier = 'low' | 'middle' | 'top' | 'star';

const TIER_POINTS: Record<Tier, number> = { low: 1, middle: 3, top: 5, star: 10 };

export interface Peg {
  x: number;
  y: number;
  tier: Tier;
  /** True once a ring hangs on it. A peg holds one ring. */
  ringed: boolean;
}

export interface Ring {
  x: number;
  y: number;
  vx: number;
  vy: number;
}

/** Which way a throw goes: degrees from straight up (positive is right), and px/s. */
export interface Aim {
  angle: number;
  speed: number;
}

export interface OrnamentTossState {
  pegs: Peg[];
  /** The ring in the air, if any. Only one flies at a time. */
  ring: Ring | null;
  ringsLeft: number;
  /** Where each missed ring lies in the snow. */
  inSnow: number[];
  score: number;
  phase: 'playing' | 'over';
}

const PEG_ROWS: { tier: Tier; y: number; xs: number[] }[] = [
  { tier: 'star', y: TREE.top - 15, xs: [0] },
  { tier: 'top', y: 150, xs: [-45, 45] },
  { tier: 'middle', y: 240, xs: [-90, 0, 90] },
  { tier: 'low', y: 330, xs: [-135, -45, 45, 135] },
];

export function createState(): OrnamentTossState {
  const pegs = PEG_ROWS.flatMap((row) =>
    row.xs.map((dx) => ({ x: TREE.x + dx, y: row.y, tier: row.tier, ringed: false })),
  );
  return { pegs, ring: null, ringsLeft: RINGS_PER_ROUND, inSnow: [], score: 0, phase: 'playing' };
}

export function pointsFor(peg: Peg): number {
  return TIER_POINTS[peg.tier];
}

export function defaultAim(): Aim {
  return { angle: 0, speed: 600 };
}

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

/** Turns or powers up the aim, as the arrow keys do, keeping it in range. */
export function nudgeAim(aim: Aim, dAngle: number, dSpeed: number): Aim {
  return {
    angle: clamp(aim.angle + dAngle, -MAX_ANGLE, MAX_ANGLE),
    speed: clamp(aim.speed + dSpeed, MIN_SPEED, MAX_SPEED),
  };
}

/**
 * The aim for a drag back from `from` to `to`, like pulling a slingshot: the
 * ring flies the opposite way to the drag, faster the further you pull.
 * Returns null for a drag too short to count.
 */
export function aimFromDrag(
  from: { x: number; y: number },
  to: { x: number; y: number },
): Aim | null {
  const dx = from.x - to.x;
  const dy = from.y - to.y;
  if (Math.hypot(dx, dy) < MIN_DRAG) return null;
  const angle = (Math.atan2(dx, -dy) * 180) / Math.PI;
  return nudgeAim({ angle, speed: Math.hypot(dx, dy) * DRAG_POWER }, 0, 0);
}

export function velocityFor(aim: Aim): { vx: number; vy: number } {
  const radians = (aim.angle * Math.PI) / 180;
  return { vx: Math.sin(radians) * aim.speed, vy: -Math.cos(radians) * aim.speed };
}

/** Where a ring thrown with `aim` is, `t` seconds after it leaves the hand. */
export function arcPoint(aim: Aim, t: number): { x: number; y: number } {
  const { vx, vy } = velocityFor(aim);
  return { x: THROWER.x + vx * t, y: THROWER.y + vy * t + (GRAVITY * t * t) / 2 };
}

/** True when a falling ring is close enough to an empty peg to hook on it. */
export function catches(peg: Peg, ring: Ring): boolean {
  return !peg.ringed && ring.vy > 0 && Math.hypot(ring.x - peg.x, ring.y - peg.y) <= CATCH_RADIUS;
}

/** Throws the next ring. Returns false if nothing was thrown. */
export function throwRing(state: OrnamentTossState, aim: Aim): boolean {
  if (state.phase !== 'playing' || state.ring || state.ringsLeft === 0) return false;
  state.ring = { x: THROWER.x, y: THROWER.y, ...velocityFor(aim) };
  state.ringsLeft -= 1;
  return true;
}

function moveRing(state: OrnamentTossState, ring: Ring, dt: number): void {
  ring.x += ring.vx * dt;
  ring.y += ring.vy * dt + (GRAVITY * dt * dt) / 2;
  ring.vy += GRAVITY * dt;

  const peg = state.pegs.find((p) => catches(p, ring));
  if (peg) {
    peg.ringed = true;
    state.score += pointsFor(peg);
    state.ring = null;
  } else if (ring.vy > 0 && ring.y >= SNOW_Y) {
    state.inSnow.push(clamp(ring.x, 0, WIDTH));
    state.ring = null;
  } else if (ring.x < -20 || ring.x > WIDTH + 20) {
    state.ring = null;
  }
}

/** Advances the game by `dt` seconds. */
export function step(state: OrnamentTossState, dt: number): void {
  let remaining = dt;
  while (state.ring && remaining > 0) {
    const sub = Math.min(remaining, MAX_SUBSTEP);
    moveRing(state, state.ring, sub);
    remaining -= sub;
  }
  if (state.ringsLeft === 0 && !state.ring) state.phase = 'over';
}

function drawRing(ctx: CanvasRenderingContext2D, x: number, y: number, tilt = 0.45) {
  ctx.strokeStyle = theme.colors.accent;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.ellipse(x, y, 13, 13 * tilt, 0, 0, Math.PI * 2);
  ctx.stroke();
}

function drawLantern(ctx: CanvasRenderingContext2D, x: number, y: number) {
  const { colors } = theme;
  ctx.strokeStyle = colors.wood;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(x, y - 14);
  ctx.lineTo(x, y - 8);
  ctx.stroke();
  ctx.fillStyle = colors.stripeA;
  ctx.beginPath();
  ctx.ellipse(x, y, 7, 9, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = colors.accent;
  ctx.fillRect(x - 4, y - 10, 8, 3);
  ctx.fillRect(x - 4, y + 7, 8, 3);
}

function drawTree(ctx: CanvasRenderingContext2D) {
  const { colors } = theme;
  ctx.fillStyle = colors.wood;
  ctx.fillRect(TREE.x - 18, TREE.base - 10, 36, SNOW_Y - TREE.base + 10);

  // Three layers of branches, each a triangle tipped with snow.
  const layers = [
    { top: TREE.top, bottom: 190, half: 110 },
    { top: 130, bottom: 280, half: 185 },
    { top: 210, bottom: TREE.base, half: TREE.halfWidth },
  ];
  for (const layer of [...layers].reverse()) {
    ctx.fillStyle = colors.water;
    ctx.beginPath();
    ctx.moveTo(TREE.x, layer.top);
    ctx.lineTo(TREE.x + layer.half, layer.bottom);
    ctx.lineTo(TREE.x - layer.half, layer.bottom);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = colors.stripeB;
    ctx.fillRect(TREE.x - layer.half, layer.bottom - 4, layer.half * 2, 4);
  }

  for (const [dx, y] of [
    [-70, 175],
    [70, 175],
    [-140, 265],
    [140, 265],
    [-190, 360],
    [0, 380],
    [190, 360],
  ]) {
    drawLantern(ctx, TREE.x + dx, y);
  }
}

function drawPeg(ctx: CanvasRenderingContext2D, peg: Peg) {
  const { colors } = theme;
  if (peg.tier === 'star') {
    ctx.fillStyle = colors.accent;
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 === 0 ? 20 : 8;
      const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
      ctx.lineTo(peg.x + Math.cos(a) * r, peg.y + Math.sin(a) * r);
    }
    ctx.closePath();
    ctx.fill();
  } else {
    ctx.fillStyle = colors.wood;
    ctx.beginPath();
    ctx.arc(peg.x, peg.y, 5, 0, Math.PI * 2);
    ctx.fill();
  }
  if (peg.ringed) {
    // A hooked ring hangs from its peg as an ornament.
    drawRing(ctx, peg.x, peg.y + 10, 1);
    ctx.fillStyle = colors.danger;
    ctx.beginPath();
    ctx.arc(peg.x, peg.y + 23, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = colors.text;
  ctx.font = canvasFont('small', 'bold');
  ctx.textAlign = 'center';
  if (!peg.ringed) ctx.fillText(String(pointsFor(peg)), peg.x, peg.y - 10);
}

function draw(ctx: CanvasRenderingContext2D, state: OrnamentTossState, aim: Aim) {
  const { colors } = theme;

  ctx.fillStyle = colors.background;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  // Booth awning.
  const stripe = WIDTH / 16;
  for (let i = 0; i < 16; i++) {
    ctx.fillStyle = i % 2 === 0 ? colors.stripeA : colors.stripeB;
    ctx.fillRect(i * stripe, 0, stripe, 30);
  }

  drawTree(ctx);
  for (const peg of state.pegs) drawPeg(ctx, peg);

  ctx.fillStyle = colors.stripeB;
  ctx.fillRect(0, SNOW_Y, WIDTH, HEIGHT - SNOW_Y);
  for (const x of state.inSnow) drawRing(ctx, x, SNOW_Y + 6, 0.3);

  if (state.ring) {
    drawRing(ctx, state.ring.x, state.ring.y);
  } else if (state.phase === 'playing') {
    // A dotted preview of the throw's first moments.
    ctx.fillStyle = colors.accent;
    for (let i = 1; i <= 8; i++) {
      const p = arcPoint(aim, i * 0.05);
      ctx.beginPath();
      ctx.arc(p.x, p.y, 3, 0, Math.PI * 2);
      ctx.fill();
    }
    drawRing(ctx, THROWER.x, THROWER.y);
  }

  ctx.fillStyle = colors.background;
  ctx.font = canvasFont('body', 'bold');
  ctx.textAlign = 'left';
  ctx.fillText(`Score ${state.score}`, 16, HEIGHT - 20);
  ctx.textAlign = 'right';
  ctx.fillText(`Rings ${state.ringsLeft}/${RINGS_PER_ROUND}`, WIDTH - 16, HEIGHT - 20);

  if (state.phase === 'over') {
    ctx.fillStyle = colors.background;
    ctx.globalAlpha = 0.8;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    ctx.globalAlpha = 1;
    ctx.textAlign = 'center';
    ctx.fillStyle = colors.accent;
    ctx.font = canvasFont('title', 'bold');
    ctx.fillText(`Out of rings! You scored ${state.score}`, WIDTH / 2, HEIGHT / 2);
    ctx.fillStyle = colors.text;
    ctx.font = canvasFont('body');
    ctx.fillText('Click or press Space to play again', WIDTH / 2, HEIGHT / 2 + 40);
  }
}

export const ornamentToss: CarnivalGame = {
  id: 'ornament-toss',
  name: 'Ornament Ring Toss',
  description: 'Hang rings on the Christmas tree. Higher pegs score more, and the star scores 10.',

  start(canvas) {
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D is not available');
    canvas.width = WIDTH;
    canvas.height = HEIGHT;

    let state = createState();
    let scoreRecorded = false;
    let aim = defaultAim();
    let dragFrom: { x: number; y: number } | null = null;

    const restart = () => {
      state = createState();
      scoreRecorded = false;
    };
    const toCanvas = (event: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      return {
        x: ((event.clientX - rect.left) / rect.width) * WIDTH,
        y: ((event.clientY - rect.top) / rect.height) * HEIGHT,
      };
    };
    const onDown = (event: PointerEvent) => {
      if (state.phase === 'over') {
        restart();
        return;
      }
      dragFrom = toCanvas(event);
      canvas.setPointerCapture?.(event.pointerId);
    };
    const onMove = (event: PointerEvent) => {
      if (!dragFrom) return;
      aim = aimFromDrag(dragFrom, toCanvas(event)) ?? aim;
    };
    const onUp = (event: PointerEvent) => {
      if (!dragFrom) return;
      const dragged = aimFromDrag(dragFrom, toCanvas(event));
      dragFrom = null;
      if (dragged) {
        aim = dragged;
        throwRing(state, aim);
      }
    };
    const onCancel = () => {
      dragFrom = null;
    };
    const onKey = (event: KeyboardEvent) => {
      const nudges: Record<string, [number, number]> = {
        ArrowLeft: [-3, 0],
        ArrowRight: [3, 0],
        ArrowUp: [0, 20],
        ArrowDown: [0, -20],
      };
      if (event.key in nudges) {
        const [dAngle, dSpeed] = nudges[event.key];
        aim = nudgeAim(aim, dAngle, dSpeed);
      } else if (event.key === ' ') {
        if (state.phase === 'over') restart();
        else throwRing(state, aim);
      } else {
        return;
      }
      event.preventDefault();
    };
    canvas.addEventListener('pointerdown', onDown);
    canvas.addEventListener('pointermove', onMove);
    canvas.addEventListener('pointerup', onUp);
    canvas.addEventListener('pointercancel', onCancel);
    window.addEventListener('keydown', onKey);

    let frame = 0;
    let last = performance.now();
    const loop = (time: number) => {
      // Cap the step so a background tab doesn't teleport the ring.
      const dt = Math.min((time - last) / 1000, 0.05);
      last = time;
      step(state, dt);
      if (state.phase === 'over' && !scoreRecorded) {
        recordScore(ornamentToss.id, state.score);
        scoreRecorded = true;
      }
      draw(ctx, state, aim);
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(frame);
      canvas.removeEventListener('pointerdown', onDown);
      canvas.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('pointerup', onUp);
      canvas.removeEventListener('pointercancel', onCancel);
      window.removeEventListener('keydown', onKey);
    };
  },
};

export default ornamentToss;
