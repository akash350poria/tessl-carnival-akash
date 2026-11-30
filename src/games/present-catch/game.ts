import { canvasFont, recordScore, theme, type CarnivalGame } from '../../carnival';

const { width: WIDTH, height: HEIGHT } = theme.canvas;

/** How long a round lasts, in seconds. */
export const ROUND_SECONDS = 60;
export const LIVES = 3;
export const BASKET_WIDTH = 110;
export const BASKET_Y = HEIGHT - 60;
const BASKET_HEIGHT = 34;
/** Pixels per second the basket moves while an arrow key, A or D is held. */
export const BASKET_SPEED = 480;
export const SLEIGH_Y = 82;
const SLEIGH_SPEED = 200;
const LANTERN_Y = 26;
/** How fast presents fall at the start of a round, and how much faster each second. */
export const BASE_FALL_SPEED = 140;
export const FALL_SPEED_UP = 4;
/** Seconds between drops at the start of a round, and the shortest gap it shrinks to. */
export const BASE_DROP_GAP = 0.9;
export const MIN_DROP_GAP = 0.35;
const DROP_GAP_SPEED_UP = 0.009;

export type ItemKind = 'small' | 'big' | 'gold' | 'coal';

/** What catching each kind scores, and how big it is. */
export const ITEMS: Record<ItemKind, { points: number; radius: number }> = {
  small: { points: 1, radius: 14 },
  big: { points: 3, radius: 22 },
  gold: { points: 10, radius: 14 },
  coal: { points: -5, radius: 13 },
};

export interface Item {
  kind: ItemKind;
  x: number;
  y: number;
  /** Pixels per second, downwards. */
  speed: number;
}

export interface PresentCatchState {
  /** The centre of the basket. */
  basketX: number;
  /** -1 while moving left, 1 while moving right, 0 when still. */
  basketDir: number;
  sleighX: number;
  /** Pixels per second; negative moves left. */
  sleighSpeed: number;
  items: Item[];
  score: number;
  lives: number;
  elapsed: number;
  /** Seconds until the sleigh drops the next item. */
  nextDrop: number;
  phase: 'playing' | 'over';
  random: () => number;
}

/** A repeatable random function for a seed (mulberry32), for tests. */
export function seededRandom(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createState(random: () => number = Math.random): PresentCatchState {
  return {
    basketX: WIDTH / 2,
    basketDir: 0,
    sleighX: WIDTH / 2,
    sleighSpeed: SLEIGH_SPEED,
    items: [],
    score: 0,
    lives: LIVES,
    elapsed: 0,
    nextDrop: BASE_DROP_GAP,
    phase: 'playing',
    random,
  };
}

/** How fast a present dropped `elapsed` seconds into the round falls. */
export function fallSpeed(elapsed: number): number {
  return BASE_FALL_SPEED + FALL_SPEED_UP * elapsed;
}

/** Seconds between drops, `elapsed` seconds into the round. */
export function dropGap(elapsed: number): number {
  return Math.max(MIN_DROP_GAP, BASE_DROP_GAP - DROP_GAP_SPEED_UP * elapsed);
}

/** Picks what falls next: 5% gold, 20% coal, 25% big and 50% small presents. */
export function pickKind(roll: number): ItemKind {
  if (roll < 0.05) return 'gold';
  if (roll < 0.25) return 'coal';
  if (roll < 0.5) return 'big';
  return 'small';
}

/** Drops one item from under the sleigh. */
export function drop(state: PresentCatchState): Item {
  const item: Item = {
    kind: pickKind(state.random()),
    x: state.sleighX,
    y: SLEIGH_Y + 20,
    speed: fallSpeed(state.elapsed),
  };
  state.items.push(item);
  return item;
}

function clampBasket(x: number): number {
  return Math.min(WIDTH - BASKET_WIDTH / 2, Math.max(BASKET_WIDTH / 2, x));
}

/** Moves the basket to follow the mouse or a finger, staying on screen. */
export function moveBasketTo(state: PresentCatchState, x: number): void {
  if (state.phase === 'playing') state.basketX = clampBasket(x);
}

/** True when the item has fallen into the basket's mouth. */
export function isCaught(item: Item, basketX: number): boolean {
  const { radius } = ITEMS[item.kind];
  const bottom = item.y + radius;
  return (
    bottom >= BASKET_Y &&
    item.y <= BASKET_Y + BASKET_HEIGHT / 2 &&
    Math.abs(item.x - basketX) <= BASKET_WIDTH / 2
  );
}

/** Scores a caught item. Coal also costs a life, and the score never drops below 0. */
export function catchItem(state: PresentCatchState, item: Item): void {
  state.score = Math.max(0, state.score + ITEMS[item.kind].points);
  if (item.kind === 'coal') {
    state.lives = Math.max(0, state.lives - 1);
    if (state.lives === 0) state.phase = 'over';
  }
}

/** Advances the game by `dt` seconds. */
export function step(state: PresentCatchState, dt: number): void {
  if (state.phase !== 'playing') return;

  state.elapsed = Math.min(ROUND_SECONDS, state.elapsed + dt);
  state.basketX = clampBasket(state.basketX + state.basketDir * BASKET_SPEED * dt);

  state.sleighX += state.sleighSpeed * dt;
  if (state.sleighX > WIDTH - 60) {
    state.sleighX = WIDTH - 60;
    state.sleighSpeed = -Math.abs(state.sleighSpeed);
  } else if (state.sleighX < 60) {
    state.sleighX = 60;
    state.sleighSpeed = Math.abs(state.sleighSpeed);
  }

  state.nextDrop -= dt;
  if (state.nextDrop <= 0) {
    drop(state);
    state.nextDrop += dropGap(state.elapsed);
  }

  const remaining: Item[] = [];
  for (const item of state.items) {
    item.y += item.speed * dt;
    if (isCaught(item, state.basketX)) {
      catchItem(state, item);
    } else if (item.y - ITEMS[item.kind].radius < HEIGHT) {
      remaining.push(item);
    }
  }
  state.items = remaining;

  if (state.elapsed >= ROUND_SECONDS) state.phase = 'over';
}

function drawLanterns(ctx: CanvasRenderingContext2D) {
  const { colors } = theme;
  ctx.strokeStyle = colors.muted;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, LANTERN_Y - 10);
  for (let x = 0; x <= WIDTH; x += 100)
    ctx.quadraticCurveTo(x + 50, LANTERN_Y + 4, x + 100, LANTERN_Y - 10);
  ctx.stroke();
  for (let x = 50; x < WIDTH; x += 100) {
    ctx.fillStyle = colors.stripeA;
    ctx.beginPath();
    ctx.ellipse(x, LANTERN_Y + 8, 11, 14, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = colors.wood;
    ctx.fillRect(x - 6, LANTERN_Y - 8, 12, 4);
    ctx.fillRect(x - 6, LANTERN_Y + 20, 12, 4);
  }
}

function drawSleigh(ctx: CanvasRenderingContext2D, x: number, facingLeft: boolean) {
  const { colors } = theme;
  ctx.save();
  ctx.translate(x, SLEIGH_Y);
  if (facingLeft) ctx.scale(-1, 1);
  ctx.strokeStyle = colors.accent;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(-40, 18);
  ctx.lineTo(36, 18);
  ctx.quadraticCurveTo(50, 18, 48, 6);
  ctx.stroke();
  ctx.fillStyle = colors.stripeA;
  ctx.beginPath();
  ctx.moveTo(-38, -14);
  ctx.lineTo(-30, 12);
  ctx.lineTo(30, 12);
  ctx.lineTo(38, -4);
  ctx.lineTo(10, -4);
  ctx.lineTo(4, -14);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = colors.accent;
  ctx.fillRect(-30, -2, 60, 4);
  ctx.restore();
}

function drawItem(ctx: CanvasRenderingContext2D, item: Item) {
  const { colors } = theme;
  const r = ITEMS[item.kind].radius;
  if (item.kind === 'coal') {
    ctx.fillStyle = colors.surface;
    ctx.strokeStyle = colors.muted;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(item.x - r, item.y);
    ctx.lineTo(item.x - r * 0.4, item.y - r);
    ctx.lineTo(item.x + r * 0.6, item.y - r * 0.8);
    ctx.lineTo(item.x + r, item.y + r * 0.2);
    ctx.lineTo(item.x + r * 0.3, item.y + r);
    ctx.lineTo(item.x - r * 0.7, item.y + r * 0.7);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    return;
  }
  const box = { small: colors.water, big: colors.stripeA, gold: colors.accent }[item.kind];
  const ribbon = item.kind === 'gold' ? colors.stripeB : colors.accent;
  ctx.fillStyle = box;
  ctx.fillRect(item.x - r, item.y - r, r * 2, r * 2);
  ctx.fillStyle = ribbon;
  ctx.fillRect(item.x - r * 0.18, item.y - r, r * 0.36, r * 2);
  ctx.fillRect(item.x - r, item.y - r * 0.18, r * 2, r * 0.36);
  ctx.beginPath();
  ctx.ellipse(item.x - r * 0.3, item.y - r - 4, r * 0.3, r * 0.2, 0, 0, Math.PI * 2);
  ctx.ellipse(item.x + r * 0.3, item.y - r - 4, r * 0.3, r * 0.2, 0, 0, Math.PI * 2);
  ctx.fill();
}

/** A basket wrapped in a furoshiki cloth, knotted at both top corners. */
function drawBasket(ctx: CanvasRenderingContext2D, x: number) {
  const { colors } = theme;
  const left = x - BASKET_WIDTH / 2;
  ctx.fillStyle = colors.wood;
  ctx.beginPath();
  ctx.moveTo(left, BASKET_Y);
  ctx.lineTo(left + BASKET_WIDTH, BASKET_Y);
  ctx.lineTo(left + BASKET_WIDTH - 10, BASKET_Y + BASKET_HEIGHT);
  ctx.lineTo(left + 10, BASKET_Y + BASKET_HEIGHT);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = colors.stripeA;
  ctx.fillRect(left + 4, BASKET_Y + 6, BASKET_WIDTH - 8, BASKET_HEIGHT - 14);
  ctx.fillStyle = colors.stripeB;
  for (let i = 0; i < 5; i++) {
    ctx.beginPath();
    ctx.arc(left + 18 + i * 18.5, BASKET_Y + 6 + (BASKET_HEIGHT - 14) / 2, 3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = colors.stripeA;
  for (const kx of [left + 4, left + BASKET_WIDTH - 4]) {
    ctx.beginPath();
    ctx.ellipse(kx, BASKET_Y - 2, 9, 6, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function draw(ctx: CanvasRenderingContext2D, state: PresentCatchState) {
  const { colors } = theme;

  ctx.fillStyle = colors.background;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  ctx.fillStyle = colors.stripeB;
  ctx.fillRect(0, HEIGHT - 20, WIDTH, 20);

  drawLanterns(ctx);
  drawSleigh(ctx, state.sleighX, state.sleighSpeed < 0);
  for (const item of state.items) drawItem(ctx, item);
  drawBasket(ctx, state.basketX);

  ctx.fillStyle = colors.text;
  ctx.font = canvasFont('body', 'bold');
  ctx.textAlign = 'left';
  ctx.fillText(`Score ${state.score}`, 16, 140);
  ctx.textAlign = 'center';
  ctx.fillText(`${Math.ceil(ROUND_SECONDS - state.elapsed)}s`, WIDTH / 2, 140);
  ctx.textAlign = 'right';
  ctx.fillStyle = colors.danger;
  ctx.fillText('♥'.repeat(state.lives) || '-', WIDTH - 16, 140);

  if (state.phase === 'over') {
    ctx.fillStyle = colors.background;
    ctx.globalAlpha = 0.8;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    ctx.globalAlpha = 1;
    ctx.textAlign = 'center';
    ctx.fillStyle = colors.accent;
    ctx.font = canvasFont('title', 'bold');
    const why = state.lives === 0 ? 'Too much coal!' : "Time's up!";
    ctx.fillText(`${why} You scored ${state.score}`, WIDTH / 2, HEIGHT / 2);
    ctx.fillStyle = colors.text;
    ctx.font = canvasFont('body');
    ctx.fillText('Click or press Space to play again', WIDTH / 2, HEIGHT / 2 + 40);
  }
}

const LEFT_KEYS = new Set(['ArrowLeft', 'a', 'A']);
const RIGHT_KEYS = new Set(['ArrowRight', 'd', 'D']);

export const presentCatch: CarnivalGame = {
  id: 'present-catch',
  name: 'Present Catch',
  description: 'Catch the presents falling from the sleigh, and dodge the coal.',

  start(canvas) {
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D is not available');
    canvas.width = WIDTH;
    canvas.height = HEIGHT;

    let state = createState();
    let scoreRecorded = false;
    let left = false;
    let right = false;
    const restart = () => {
      state = createState();
      scoreRecorded = false;
    };

    const toCanvasX = (event: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      return ((event.clientX - rect.left) / rect.width) * WIDTH;
    };
    const onMove = (event: PointerEvent) => moveBasketTo(state, toCanvasX(event));
    const onDown = (event: PointerEvent) => {
      if (state.phase === 'over') restart();
      else moveBasketTo(state, toCanvasX(event));
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (LEFT_KEYS.has(event.key)) left = true;
      else if (RIGHT_KEYS.has(event.key)) right = true;
      else if ((event.key === ' ' || event.key === 'Enter') && state.phase === 'over') restart();
      else return;
      event.preventDefault();
    };
    const onKeyUp = (event: KeyboardEvent) => {
      if (LEFT_KEYS.has(event.key)) left = false;
      if (RIGHT_KEYS.has(event.key)) right = false;
    };
    const onBlur = () => {
      left = false;
      right = false;
    };
    canvas.addEventListener('pointermove', onMove);
    canvas.addEventListener('pointerdown', onDown);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);

    let frame = 0;
    let last = performance.now();
    const loop = (time: number) => {
      // Cap the step so a background tab doesn't teleport everything.
      const dt = Math.min((time - last) / 1000, 0.05);
      last = time;
      state.basketDir = (right ? 1 : 0) - (left ? 1 : 0);
      step(state, dt);
      if (state.phase === 'over' && !scoreRecorded) {
        recordScore(presentCatch.id, state.score);
        scoreRecorded = true;
      }
      draw(ctx, state);
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(frame);
      canvas.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('pointerdown', onDown);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  },
};

export default presentCatch;
