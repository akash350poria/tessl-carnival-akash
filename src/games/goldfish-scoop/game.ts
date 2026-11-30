import { canvasFont, recordScore, theme, type CarnivalGame } from '../../carnival';

const { width: WIDTH, height: HEIGHT } = theme.canvas;

/** How long a round lasts, in seconds. */
export const ROUND_SECONDS = 60;
/** The tub of water the fish swim in. */
export const TUB = { x: 40, y: 110, w: 560, h: 340 } as const;
/** The bowl the caught fish go into, beside the tub. */
const BOWL = { x: 690, y: 330, r: 70 } as const;
export const FISH_COUNT = 10;
/** How far from its centre the poi catches a fish. */
export const POI_RADIUS = 38;
/** Pixels per second the poi moves while an arrow key or WASD is held. */
export const POI_SPEED = 320;
/** Paper the poi loses each second it sits still in the water (it starts with 1). */
export const STILL_WEAR = 0.04;
/** Paper the poi loses for each pixel it moves through the water. */
export const MOVE_WEAR = 0.0005;
const LANTERN_Y = 30;

export type FishKind = 'orange' | 'candy' | 'gold';

/** What catching each kind scores, how big it is and how fast it swims. */
export const FISH: Record<FishKind, { points: number; length: number; speed: number }> = {
  orange: { points: 1, length: 30, speed: 60 },
  candy: { points: 3, length: 30, speed: 90 },
  gold: { points: 10, length: 24, speed: 130 },
};

export interface Fish {
  kind: FishKind;
  x: number;
  y: number;
  /** The direction it swims, in radians. */
  heading: number;
  /** Seconds until it picks a new direction. */
  turnIn: number;
}

export interface GoldfishScoopState {
  fish: Fish[];
  /** The centre of the poi. */
  poiX: number;
  poiY: number;
  /** -1, 0 or 1 on each axis while arrow keys are held. */
  poiDirX: number;
  poiDirY: number;
  /** True while the poi is in the water. */
  dipped: boolean;
  /** How much paper is left, from 1 down to 0. At 0 it tears. */
  paper: number;
  /** Pixels the poi has moved since the last step. */
  moved: number;
  /** The fish caught this round, in the order they went into the bowl. */
  bowl: FishKind[];
  score: number;
  elapsed: number;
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

/** Picks a fish's kind: 5% gold, 20% candy cane and 75% orange. */
export function pickKind(roll: number): FishKind {
  if (roll < 0.05) return 'gold';
  if (roll < 0.25) return 'candy';
  return 'orange';
}

/** A new fish somewhere in the tub, swimming in a random direction. */
export function spawnFish(random: () => number): Fish {
  const margin = 30;
  return {
    kind: pickKind(random()),
    x: TUB.x + margin + random() * (TUB.w - margin * 2),
    y: TUB.y + margin + random() * (TUB.h - margin * 2),
    heading: random() * Math.PI * 2,
    turnIn: 1 + random() * 2,
  };
}

export function createState(random: () => number = Math.random): GoldfishScoopState {
  return {
    fish: Array.from({ length: FISH_COUNT }, () => spawnFish(random)),
    poiX: TUB.x + TUB.w / 2,
    poiY: TUB.y + TUB.h / 2,
    poiDirX: 0,
    poiDirY: 0,
    dipped: false,
    paper: 1,
    moved: 0,
    bowl: [],
    score: 0,
    elapsed: 0,
    phase: 'playing',
    random,
  };
}

/** Swims one fish for `dt` seconds, turning now and then and off the tub's walls. */
export function swim(fish: Fish, dt: number, random: () => number): void {
  fish.turnIn -= dt;
  if (fish.turnIn <= 0) {
    fish.heading += (random() - 0.5) * Math.PI;
    fish.turnIn = 1 + random() * 2;
  }
  const speed = FISH[fish.kind].speed;
  fish.x += Math.cos(fish.heading) * speed * dt;
  fish.y += Math.sin(fish.heading) * speed * dt;
  const half = FISH[fish.kind].length / 2;
  const [left, right] = [TUB.x + half, TUB.x + TUB.w - half];
  const [top, bottom] = [TUB.y + half, TUB.y + TUB.h - half];
  if (fish.x < left || fish.x > right) {
    fish.x = Math.min(right, Math.max(left, fish.x));
    fish.heading = Math.PI - fish.heading;
  }
  if (fish.y < top || fish.y > bottom) {
    fish.y = Math.min(bottom, Math.max(top, fish.y));
    fish.heading = -fish.heading;
  }
}

/** Paper the poi loses in the water over `dt` seconds while moving `distance` pixels. */
export function paperWear(dt: number, distance: number): number {
  return STILL_WEAR * dt + MOVE_WEAR * distance;
}

/** Moves the poi to (x, y), kept over the tub, and counts how far it went. */
export function movePoiTo(state: GoldfishScoopState, x: number, y: number): void {
  if (state.phase !== 'playing') return;
  const nx = Math.min(TUB.x + TUB.w, Math.max(TUB.x, x));
  const ny = Math.min(TUB.y + TUB.h, Math.max(TUB.y, y));
  state.moved += Math.hypot(nx - state.poiX, ny - state.poiY);
  state.poiX = nx;
  state.poiY = ny;
}

export function isOverPoi(state: GoldfishScoopState, fish: Fish): boolean {
  return Math.hypot(fish.x - state.poiX, fish.y - state.poiY) <= POI_RADIUS;
}

/** Puts the poi into the water. Returns false if it can't go in. */
export function dip(state: GoldfishScoopState): boolean {
  if (state.phase !== 'playing' || state.dipped) return false;
  state.dipped = true;
  state.moved = 0;
  return true;
}

/**
 * Lifts the poi out of the water. Every fish over it is caught: it scores,
 * goes into the bowl, and a new fish takes its place in the tub. Returns the
 * fish caught.
 */
export function lift(state: GoldfishScoopState): Fish[] {
  if (state.phase !== 'playing' || !state.dipped) return [];
  state.dipped = false;
  const caught = state.fish.filter((fish) => isOverPoi(state, fish));
  for (const fish of caught) {
    state.score += FISH[fish.kind].points;
    state.bowl.push(fish.kind);
  }
  state.fish = state.fish.map((fish) => (caught.includes(fish) ? spawnFish(state.random) : fish));
  return caught;
}

/** Advances the game by `dt` seconds. */
export function step(state: GoldfishScoopState, dt: number): void {
  if (state.phase !== 'playing') return;
  state.elapsed += dt;

  if (state.poiDirX !== 0 || state.poiDirY !== 0) {
    const length = Math.hypot(state.poiDirX, state.poiDirY);
    movePoiTo(
      state,
      state.poiX + (state.poiDirX / length) * POI_SPEED * dt,
      state.poiY + (state.poiDirY / length) * POI_SPEED * dt,
    );
  }

  for (const fish of state.fish) swim(fish, dt, state.random);

  if (state.dipped) {
    state.paper = Math.max(0, state.paper - paperWear(dt, state.moved));
    if (state.paper === 0) {
      // The paper tears, and whatever was over it swims away.
      state.dipped = false;
      state.phase = 'over';
    }
  }
  state.moved = 0;

  if (state.elapsed >= ROUND_SECONDS) {
    state.elapsed = ROUND_SECONDS;
    state.phase = 'over';
  }
}

/** A string of paper lanterns across the top of the stall. */
function drawLanterns(ctx: CanvasRenderingContext2D) {
  const { colors } = theme;
  ctx.strokeStyle = colors.muted;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, LANTERN_Y - 12);
  ctx.quadraticCurveTo(WIDTH / 2, LANTERN_Y + 12, WIDTH, LANTERN_Y - 12);
  ctx.stroke();
  for (let i = 0; i < 10; i++) {
    const x = 40 + i * 80;
    const t = x / WIDTH;
    const y = LANTERN_Y - 12 + 24 * t * (1 - t) * 2 + 8;
    ctx.fillStyle = i % 2 === 0 ? colors.stripeA : colors.stripeB;
    ctx.beginPath();
    ctx.ellipse(x, y + 10, 11, 15, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = colors.surface;
    ctx.fillRect(x - 6, y - 7, 12, 4);
    ctx.fillRect(x - 6, y + 23, 12, 4);
  }
}

/** A fish nosing along `heading`, with a forked tail. */
function drawFish(
  ctx: CanvasRenderingContext2D,
  kind: FishKind,
  x: number,
  y: number,
  heading: number,
  scale = 1,
) {
  const { colors } = theme;
  const length = FISH[kind].length * scale;
  const body = { orange: colors.danger, candy: colors.stripeB, gold: colors.accent }[kind];
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(heading);
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.ellipse(0, 0, length / 2, length / 4, 0, 0, Math.PI * 2);
  ctx.moveTo(-length * 0.4, 0);
  ctx.lineTo(-length * 0.75, -length * 0.25);
  ctx.lineTo(-length * 0.65, 0);
  ctx.lineTo(-length * 0.75, length * 0.25);
  ctx.closePath();
  ctx.fill();
  if (kind === 'candy') {
    // Red stripes slanting across a white body, like a candy cane.
    ctx.strokeStyle = colors.stripeA;
    ctx.lineWidth = Math.max(2, length * 0.1);
    ctx.beginPath();
    for (const sx of [-0.3, -0.05, 0.2]) {
      ctx.moveTo(sx * length - length * 0.06, -length * 0.22);
      ctx.lineTo(sx * length + length * 0.06, length * 0.22);
    }
    ctx.stroke();
  }
  ctx.fillStyle = colors.background;
  ctx.beginPath();
  ctx.arc(length * 0.3, -length * 0.06, Math.max(1.5, length * 0.05), 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** The poi: a ring of a frame with paper across it, and a handle. */
function drawPoi(ctx: CanvasRenderingContext2D, state: GoldfishScoopState) {
  const { colors } = theme;
  const { poiX: x, poiY: y } = state;
  ctx.strokeStyle = colors.wood;
  ctx.lineWidth = 8;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x + POI_RADIUS * 0.7, y + POI_RADIUS * 0.7);
  ctx.lineTo(x + POI_RADIUS * 1.6, y + POI_RADIUS * 1.6);
  ctx.stroke();
  ctx.lineCap = 'butt';

  ctx.fillStyle = colors.stripeB;
  ctx.globalAlpha = state.dipped ? 0.25 : 0.55;
  ctx.beginPath();
  ctx.arc(x, y, POI_RADIUS, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.strokeStyle = state.dipped ? colors.wood : colors.accent;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(x, y, POI_RADIUS, 0, Math.PI * 2);
  ctx.stroke();
}

/** The bowl beside the tub, with every fish caught this round swimming in it. */
function drawBowl(ctx: CanvasRenderingContext2D, state: GoldfishScoopState) {
  const { colors } = theme;
  ctx.fillStyle = colors.water;
  ctx.globalAlpha = 0.5;
  ctx.beginPath();
  ctx.arc(BOWL.x, BOWL.y, BOWL.r, Math.PI * 0.1, Math.PI * 0.9, true);
  ctx.closePath();
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.strokeStyle = colors.stripeB;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(BOWL.x, BOWL.y, BOWL.r, Math.PI * 0.1, Math.PI * 0.9, true);
  ctx.stroke();
  // Twelve at most, so a lucky round doesn't overflow the bowl.
  state.bowl.slice(-12).forEach((kind, i) => {
    const x = BOWL.x - 45 + (i % 4) * 30;
    const y = BOWL.y - 30 + Math.floor(i / 4) * 24;
    drawFish(ctx, kind, x, y, i % 2 === 0 ? 0 : Math.PI, 0.7);
  });
  ctx.fillStyle = colors.text;
  ctx.font = canvasFont('small');
  ctx.textAlign = 'center';
  ctx.fillText(`${state.bowl.length} in the bowl`, BOWL.x, BOWL.y + BOWL.r + 24);
}

function draw(ctx: CanvasRenderingContext2D, state: GoldfishScoopState) {
  const { colors } = theme;

  ctx.fillStyle = colors.background;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  drawLanterns(ctx);

  // The tub: a wooden rim round the water.
  ctx.fillStyle = colors.wood;
  ctx.fillRect(TUB.x - 10, TUB.y - 10, TUB.w + 20, TUB.h + 20);
  ctx.fillStyle = colors.water;
  ctx.fillRect(TUB.x, TUB.y, TUB.w, TUB.h);

  for (const fish of state.fish) drawFish(ctx, fish.kind, fish.x, fish.y, fish.heading);
  drawPoi(ctx, state);
  drawBowl(ctx, state);

  ctx.fillStyle = colors.text;
  ctx.font = canvasFont('body', 'bold');
  ctx.textAlign = 'left';
  ctx.fillText(`Score ${state.score}`, TUB.x + TUB.w + 30, TUB.y + 10);
  ctx.fillText(`${Math.ceil(ROUND_SECONDS - state.elapsed)}s`, TUB.x + TUB.w + 30, TUB.y + 40);

  // The wear bar: how much paper is left on the poi.
  const bar = { x: TUB.x + TUB.w + 30, y: TUB.y + 70, w: 140, h: 16 };
  ctx.font = canvasFont('small');
  ctx.fillText('Paper', bar.x, bar.y - 6);
  ctx.fillStyle = colors.surface;
  ctx.fillRect(bar.x, bar.y, bar.w, bar.h);
  ctx.fillStyle = state.paper > 0.3 ? colors.stripeB : colors.danger;
  ctx.fillRect(bar.x, bar.y, bar.w * state.paper, bar.h);

  if (state.phase === 'over') {
    ctx.fillStyle = colors.background;
    ctx.globalAlpha = 0.8;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    ctx.globalAlpha = 1;
    ctx.textAlign = 'center';
    ctx.fillStyle = colors.accent;
    ctx.font = canvasFont('title', 'bold');
    const why = state.paper === 0 ? 'The paper tore!' : "Time's up!";
    ctx.fillText(`${why} You scored ${state.score}`, WIDTH / 2, HEIGHT / 2);
    ctx.fillStyle = colors.text;
    ctx.font = canvasFont('body');
    ctx.fillText('Click or press Space to play again', WIDTH / 2, HEIGHT / 2 + 40);
  }
}

const ARROWS: Record<string, [number, number]> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
};

export const goldfishScoop: CarnivalGame = {
  id: 'goldfish-scoop',
  name: 'Goldfish Scoop',
  description:
    'Scoop goldfish with a paper poi before it tears. Candy cane and gold fish score more.',

  start(canvas) {
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D is not available');
    canvas.width = WIDTH;
    canvas.height = HEIGHT;

    let state = createState();
    let scoreRecorded = false;
    const held = new Set<string>();
    const restart = () => {
      state = createState();
      scoreRecorded = false;
    };

    const toCanvas = (event: PointerEvent): [number, number] => {
      const rect = canvas.getBoundingClientRect();
      return [
        ((event.clientX - rect.left) / rect.width) * WIDTH,
        ((event.clientY - rect.top) / rect.height) * HEIGHT,
      ];
    };
    const onMove = (event: PointerEvent) => movePoiTo(state, ...toCanvas(event));
    const onDown = (event: PointerEvent) => {
      if (state.phase === 'over') {
        restart();
        return;
      }
      movePoiTo(state, ...toCanvas(event));
      dip(state);
    };
    const onUp = () => lift(state);
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key in ARROWS) held.add(event.key);
      else if (event.key === ' ') {
        if (state.phase === 'over') {
          if (!event.repeat) restart();
        } else dip(state);
      } else return;
      event.preventDefault();
    };
    const onKeyUp = (event: KeyboardEvent) => {
      held.delete(event.key);
      if (event.key === ' ') lift(state);
    };
    const onBlur = () => {
      held.clear();
      lift(state);
    };
    canvas.addEventListener('pointermove', onMove);
    canvas.addEventListener('pointerdown', onDown);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);

    let frame = 0;
    let last = performance.now();
    const loop = (time: number) => {
      // Cap the step so a background tab doesn't teleport everything.
      const dt = Math.min((time - last) / 1000, 0.05);
      last = time;
      state.poiDirX = 0;
      state.poiDirY = 0;
      for (const key of held) {
        state.poiDirX += ARROWS[key][0];
        state.poiDirY += ARROWS[key][1];
      }
      step(state, dt);
      if (state.phase === 'over' && !scoreRecorded) {
        recordScore(goldfishScoop.id, state.score);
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
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  },
};

export default goldfishScoop;
