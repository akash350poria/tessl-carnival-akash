import { canvasFont, recordScore, theme, type CarnivalGame } from '../../carnival';

const { width: WIDTH, height: HEIGHT } = theme.canvas;

export const SNOWBALLS = 10;
/** Bonus for knocking the last daruma off a shelf. */
export const SHELF_BONUS = 5;
/** How long, in seconds, a snowball takes to reach where it was aimed. */
export const FLIGHT_TIME = 0.4;
export const THROWER = { x: WIDTH / 2, y: HEIGHT - 30 } as const;
const ARC_HEIGHT = 60;
const FALL_GRAVITY = 900;

export type DarumaKind = 'plain' | 'hat' | 'gold';

const POINTS: Record<DarumaKind, number> = { plain: 1, hat: 3, gold: 5 };
const RADIUS: Record<DarumaKind, number> = { plain: 22, hat: 22, gold: 14 };

/** The shelves from the top down: where they stand, and who stands on each. */
export const SHELVES: { y: number; darumas: DarumaKind[] }[] = [
  { y: 120, darumas: ['plain', 'gold', 'plain'] },
  { y: 210, darumas: ['plain', 'hat', 'plain', 'hat', 'plain'] },
  { y: 300, darumas: ['hat', 'plain', 'plain', 'plain', 'plain', 'hat'] },
];
const SHELF_SPACING = 70;

export interface Daruma {
  x: number;
  y: number;
  radius: number;
  kind: DarumaKind;
  /** Index into SHELVES. */
  shelf: number;
  standing: boolean;
  /** Fall velocity, in pixels per second, once knocked off. */
  vx: number;
  vy: number;
}

export interface Snowball {
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  /** Seconds since it was thrown. */
  age: number;
}

export interface DarumaTossState {
  darumas: Daruma[];
  /** The snowball in the air, if any. Only one flies at a time. */
  snowball: Snowball | null;
  snowballs: number;
  score: number;
  phase: 'playing' | 'over';
}

export function createState(): DarumaTossState {
  const darumas = SHELVES.flatMap((shelf, index) =>
    shelf.darumas.map((kind, i) => {
      const radius = RADIUS[kind];
      return {
        x: WIDTH / 2 + (i - (shelf.darumas.length - 1) / 2) * SHELF_SPACING,
        // Stand on the shelf: the bottom of the doll touches the plank.
        y: shelf.y - radius,
        radius,
        kind,
        shelf: index,
        standing: true,
        vx: 0,
        vy: 0,
      };
    }),
  );
  return { darumas, snowball: null, snowballs: SNOWBALLS, score: 0, phase: 'playing' };
}

export function pointsFor(kind: DarumaKind): number {
  return POINTS[kind];
}

/** The standing daruma under the point, if any. */
export function darumaAt(state: DarumaTossState, x: number, y: number): Daruma | undefined {
  return state.darumas.find((d) => d.standing && Math.hypot(x - d.x, y - d.y) <= d.radius);
}

export function isShelfCleared(state: DarumaTossState, shelf: number): boolean {
  return state.darumas.every((d) => d.shelf !== shelf || !d.standing);
}

/** Knocks a daruma off its shelf and returns the points it earned, bonus included. */
export function knockDown(state: DarumaTossState, daruma: Daruma, hitX = daruma.x): number {
  if (!daruma.standing) return 0;
  daruma.standing = false;
  // Tip away from where the snowball struck, then fall.
  daruma.vx = Math.sign(daruma.x - hitX || 1) * 120;
  daruma.vy = -200;
  let points = pointsFor(daruma.kind);
  if (isShelfCleared(state, daruma.shelf)) points += SHELF_BONUS;
  state.score += points;
  return points;
}

/** Throws one snowball at the aim point. Returns false if nothing was thrown. */
export function throwSnowball(state: DarumaTossState, aimX: number, aimY: number): boolean {
  if (state.phase !== 'playing' || state.snowballs === 0 || state.snowball) return false;
  state.snowball = { fromX: THROWER.x, fromY: THROWER.y, toX: aimX, toY: aimY, age: 0 };
  state.snowballs -= 1;
  return true;
}

/** Where a snowball is now, and how big it looks as it flies away. */
export function snowballPosition(ball: Snowball) {
  const t = Math.min(ball.age / FLIGHT_TIME, 1);
  return {
    x: ball.fromX + (ball.toX - ball.fromX) * t,
    y: ball.fromY + (ball.toY - ball.fromY) * t - Math.sin(Math.PI * t) * ARC_HEIGHT,
    radius: 12 - 5 * t,
  };
}

/** Advances the game by `dt` seconds. */
export function step(state: DarumaTossState, dt: number): void {
  const ball = state.snowball;
  if (ball) {
    ball.age += dt;
    if (ball.age >= FLIGHT_TIME) {
      const target = darumaAt(state, ball.toX, ball.toY);
      if (target) knockDown(state, target, ball.toX);
      state.snowball = null;
    }
  }

  for (const daruma of state.darumas) {
    if (daruma.standing || daruma.y > HEIGHT + daruma.radius) continue;
    daruma.vy += FALL_GRAVITY * dt;
    daruma.x += daruma.vx * dt;
    daruma.y += daruma.vy * dt;
  }

  const allDown = state.darumas.every((d) => !d.standing);
  if (state.phase === 'playing' && !state.snowball && (state.snowballs === 0 || allDown)) {
    state.phase = 'over';
  }
}

/** A round red daruma with a white face, and a Santa hat or gold body when it has one. */
function drawDaruma(ctx: CanvasRenderingContext2D, d: Daruma) {
  const { colors } = theme;
  const { x, y, radius: r } = d;

  ctx.fillStyle = d.kind === 'gold' ? colors.accent : colors.stripeA;
  ctx.beginPath();
  ctx.ellipse(x, y, 0.9 * r, r, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = colors.stripeB;
  ctx.beginPath();
  ctx.ellipse(x, y - 0.2 * r, 0.55 * r, 0.45 * r, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = colors.background;
  ctx.beginPath();
  for (const ex of [-0.22, 0.22]) {
    ctx.moveTo(x + ex * r + 0.1 * r, y - 0.25 * r);
    ctx.arc(x + ex * r, y - 0.25 * r, 0.1 * r, 0, Math.PI * 2);
  }
  ctx.fill();

  if (d.kind === 'hat') {
    ctx.fillStyle = colors.danger;
    ctx.beginPath();
    ctx.moveTo(x - 0.6 * r, y - 0.75 * r);
    ctx.lineTo(x + 0.6 * r, y - 0.75 * r);
    ctx.lineTo(x + 0.75 * r, y - 1.6 * r);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = colors.stripeB;
    ctx.fillRect(x - 0.7 * r, y - 0.9 * r, 1.4 * r, 0.25 * r);
    ctx.beginPath();
    ctx.arc(x + 0.75 * r, y - 1.6 * r, 0.18 * r, 0, Math.PI * 2);
    ctx.fill();
  }
}

function draw(
  ctx: CanvasRenderingContext2D,
  state: DarumaTossState,
  aim: { x: number; y: number },
) {
  const { colors } = theme;

  ctx.fillStyle = colors.background;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  // Back of the stall, and a string of lanterns across the top.
  ctx.fillStyle = colors.surface;
  ctx.fillRect(60, 40, WIDTH - 120, SHELVES[SHELVES.length - 1].y + 10 - 40);
  ctx.strokeStyle = colors.muted;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, 20);
  ctx.quadraticCurveTo(WIDTH / 2, 50, WIDTH, 20);
  ctx.stroke();
  for (let i = 1; i < 10; i++) {
    const lx = (WIDTH / 10) * i;
    // Hang each lantern just below the string's curve.
    const t = lx / WIDTH;
    const ly = 20 + 60 * t * (1 - t) + 12;
    ctx.fillStyle = i % 2 === 0 ? colors.accent : colors.danger;
    ctx.beginPath();
    ctx.ellipse(lx, ly, 9, 12, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  for (const shelf of SHELVES) {
    ctx.fillStyle = colors.wood;
    ctx.fillRect(60, shelf.y, WIDTH - 120, 8);
  }

  for (const daruma of state.darumas) drawDaruma(ctx, daruma);

  if (state.snowball) {
    const ball = snowballPosition(state.snowball);
    ctx.fillStyle = colors.stripeB;
    ctx.beginPath();
    ctx.arc(ball.x, ball.y, ball.radius, 0, Math.PI * 2);
    ctx.fill();
  }

  // Aim marker, and the snowball waiting in hand.
  if (state.phase === 'playing') {
    ctx.strokeStyle = colors.accent;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(aim.x, aim.y, 10, 0, Math.PI * 2);
    ctx.moveTo(aim.x - 14, aim.y);
    ctx.lineTo(aim.x + 14, aim.y);
    ctx.moveTo(aim.x, aim.y - 14);
    ctx.lineTo(aim.x, aim.y + 14);
    ctx.stroke();
    if (!state.snowball && state.snowballs > 0) {
      ctx.fillStyle = colors.stripeB;
      ctx.beginPath();
      ctx.arc(THROWER.x, THROWER.y, 12, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.fillStyle = colors.text;
  ctx.font = canvasFont('body', 'bold');
  ctx.textAlign = 'left';
  ctx.fillText(`Score ${state.score}`, 16, HEIGHT - 20);
  ctx.textAlign = 'right';
  ctx.fillText(`Snowballs ${state.snowballs}/${SNOWBALLS}`, WIDTH - 16, HEIGHT - 20);

  if (state.phase === 'over') {
    ctx.fillStyle = colors.background;
    ctx.globalAlpha = 0.8;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    ctx.globalAlpha = 1;
    ctx.textAlign = 'center';
    ctx.fillStyle = colors.accent;
    ctx.font = canvasFont('title', 'bold');
    const cleared = state.darumas.every((d) => !d.standing);
    ctx.fillText(
      `${cleared ? 'Every daruma down!' : 'Out of snowballs!'} You scored ${state.score}`,
      WIDTH / 2,
      HEIGHT / 2,
    );
    ctx.fillStyle = colors.text;
    ctx.font = canvasFont('body');
    ctx.fillText('Click to play again', WIDTH / 2, HEIGHT / 2 + 40);
  }
}

export const darumaToss: CarnivalGame = {
  id: 'daruma-toss',
  name: 'Snowball Daruma Toss',
  description:
    'Knock the daruma off the shelves with 10 snowballs. Santa hats and gold score more.',

  start(canvas) {
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D is not available');
    canvas.width = WIDTH;
    canvas.height = HEIGHT;

    let state = createState();
    let scoreRecorded = false;
    const aim = { x: WIDTH / 2, y: SHELVES[0].y };

    const toCanvas = (event: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      return {
        x: ((event.clientX - rect.left) / rect.width) * WIDTH,
        y: ((event.clientY - rect.top) / rect.height) * HEIGHT,
      };
    };
    const onMove = (event: PointerEvent) => Object.assign(aim, toCanvas(event));
    const onDown = (event: PointerEvent) => {
      Object.assign(aim, toCanvas(event));
      if (state.phase === 'over') {
        state = createState();
        scoreRecorded = false;
      } else {
        throwSnowball(state, aim.x, aim.y);
      }
    };
    canvas.addEventListener('pointermove', onMove);
    canvas.addEventListener('pointerdown', onDown);

    let frame = 0;
    let last = performance.now();
    const loop = (time: number) => {
      // Cap the step so a background tab doesn't teleport everything.
      const dt = Math.min((time - last) / 1000, 0.05);
      last = time;
      step(state, dt);
      if (state.phase === 'over' && !scoreRecorded) {
        recordScore(darumaToss.id, state.score);
        scoreRecorded = true;
      }
      draw(ctx, state, aim);
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(frame);
      canvas.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('pointerdown', onDown);
    };
  },
};

export default darumaToss;
