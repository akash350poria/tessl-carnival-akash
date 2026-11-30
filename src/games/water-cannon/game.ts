import { canvasFont, recordScore, theme, type CarnivalGame } from '../../carnival';

const { width: WIDTH, height: HEIGHT } = theme.canvas;

export const TANK_SIZE = 15;
export const SHOT_SPEED = 700;
export const CANNON = { x: WIDTH / 2, y: HEIGHT - 30 } as const;
const RAILS = [
  { y: 110, speed: 180, radius: 22 },
  { y: 200, speed: -120, radius: 28 },
  { y: 290, speed: 60, radius: 34 },
];
const TARGETS_PER_RAIL = 3;
/** Crumbs a gingerbread man breaks into when a shot hits it. */
export const CRUMBS = 8;
/** How long, in seconds, the crumbs fly before they're gone. */
export const CRUMB_LIFE = 0.6;
const CRUMB_SPEED = 160;
const CRUMB_GRAVITY = 500;

export interface Target {
  x: number;
  y: number;
  radius: number;
  /** Pixels per second; negative moves left. */
  speed: number;
}

export interface Shot {
  x: number;
  y: number;
  vx: number;
  vy: number;
}

export interface Crumb {
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
}

export interface WaterCannonState {
  targets: Target[];
  shots: Shot[];
  crumbs: Crumb[];
  tank: number;
  score: number;
  phase: 'playing' | 'over';
}

export function createState(): WaterCannonState {
  const spacing = WIDTH / TARGETS_PER_RAIL;
  const targets = RAILS.flatMap((rail) =>
    Array.from({ length: TARGETS_PER_RAIL }, (_, i) => ({
      x: spacing * i + spacing / 2,
      y: rail.y,
      radius: rail.radius,
      speed: rail.speed,
    })),
  );
  return { targets, shots: [], crumbs: [], tank: TANK_SIZE, score: 0, phase: 'playing' };
}

/** Faster targets are worth more: 10 points per 60 px/s, rounded up. */
export function scoreForHit(target: Target): number {
  return 10 * Math.ceil(Math.abs(target.speed) / 60);
}

export function isHit(shot: Shot, target: Target): boolean {
  return Math.hypot(shot.x - target.x, shot.y - target.y) <= target.radius;
}

/** Breaks a gingerbread man into crumbs that fly out from where it was hit. */
export function crumble(x: number, y: number): Crumb[] {
  return Array.from({ length: CRUMBS }, (_, i) => {
    const angle = (i / CRUMBS) * Math.PI * 2;
    return {
      x,
      y,
      vx: Math.cos(angle) * CRUMB_SPEED,
      vy: Math.sin(angle) * CRUMB_SPEED - CRUMB_SPEED / 2,
      age: 0,
    };
  });
}

/** Fires one shot of water towards the aim point. Returns false if nothing fired. */
export function fire(state: WaterCannonState, aimX: number, aimY: number): boolean {
  if (state.phase !== 'playing' || state.tank === 0) return false;
  const dx = aimX - CANNON.x;
  const dy = Math.min(aimY - CANNON.y, -1);
  const length = Math.hypot(dx, dy);
  state.shots.push({
    x: CANNON.x,
    y: CANNON.y,
    vx: (dx / length) * SHOT_SPEED,
    vy: (dy / length) * SHOT_SPEED,
  });
  state.tank -= 1;
  return true;
}

/** Advances the game by `dt` seconds. */
export function step(state: WaterCannonState, dt: number): void {
  for (const target of state.targets) {
    target.x += target.speed * dt;
    if (target.x > WIDTH + target.radius) target.x = -target.radius;
    if (target.x < -target.radius) target.x = WIDTH + target.radius;
  }

  const remaining: Shot[] = [];
  for (const shot of state.shots) {
    shot.x += shot.vx * dt;
    shot.y += shot.vy * dt;
    const target = state.targets.find((t) => isHit(shot, t));
    if (target) {
      state.score += scoreForHit(target);
      state.crumbs.push(...crumble(target.x, target.y));
      // Send the soaked gingerbread man back to the start of its rail.
      target.x = target.speed > 0 ? -target.radius : WIDTH + target.radius;
    } else if (shot.y > -10 && shot.x > -10 && shot.x < WIDTH + 10) {
      remaining.push(shot);
    }
  }
  state.shots = remaining;

  for (const crumb of state.crumbs) {
    crumb.age += dt;
    crumb.vy += CRUMB_GRAVITY * dt;
    crumb.x += crumb.vx * dt;
    crumb.y += crumb.vy * dt;
  }
  state.crumbs = state.crumbs.filter((c) => c.age < CRUMB_LIFE);

  if (state.tank === 0 && state.shots.length === 0) state.phase = 'over';
}

/** A gingerbread man that fits inside a circle of `r` round (x, y), iced and buttoned. */
function drawGingerbreadMan(ctx: CanvasRenderingContext2D, x: number, y: number, r: number) {
  const { colors } = theme;
  const limbs: [number, number, number, number][] = [
    [x - 0.15 * r, y - 0.1 * r, x - 0.8 * r, y - 0.25 * r],
    [x + 0.15 * r, y - 0.1 * r, x + 0.8 * r, y - 0.25 * r],
    [x - 0.1 * r, y + 0.3 * r, x - 0.45 * r, y + 0.8 * r],
    [x + 0.1 * r, y + 0.3 * r, x + 0.45 * r, y + 0.8 * r],
  ];

  ctx.lineCap = 'round';
  ctx.strokeStyle = colors.wood;
  ctx.lineWidth = 0.38 * r;
  ctx.beginPath();
  for (const [x0, y0, x1, y1] of limbs) {
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
  }
  ctx.stroke();
  ctx.fillStyle = colors.wood;
  ctx.beginPath();
  ctx.ellipse(x, y + 0.1 * r, 0.36 * r, 0.42 * r, 0, 0, Math.PI * 2);
  ctx.moveTo(x + 0.32 * r, y - 0.55 * r);
  ctx.arc(x, y - 0.55 * r, 0.32 * r, 0, Math.PI * 2);
  ctx.fill();

  // White icing across each hand and foot, and a face.
  ctx.strokeStyle = colors.stripeB;
  ctx.lineWidth = Math.max(1.5, 0.06 * r);
  ctx.beginPath();
  for (const [x0, y0, x1, y1] of limbs) {
    const ex = x0 + (x1 - x0) * 0.75;
    const ey = y0 + (y1 - y0) * 0.75;
    const nx = -(y1 - y0) * 0.25;
    const ny = (x1 - x0) * 0.25;
    ctx.moveTo(ex - nx, ey - ny);
    ctx.lineTo(ex + nx, ey + ny);
  }
  ctx.moveTo(x + 0.15 * r, y - 0.5 * r);
  ctx.arc(x, y - 0.5 * r, 0.15 * r, 0, Math.PI);
  ctx.stroke();
  ctx.lineCap = 'butt';

  ctx.fillStyle = colors.stripeB;
  ctx.beginPath();
  for (const ex of [-0.12, 0.12]) {
    ctx.moveTo(x + ex * r + 0.05 * r, y - 0.62 * r);
    ctx.arc(x + ex * r, y - 0.62 * r, 0.05 * r, 0, Math.PI * 2);
  }
  ctx.fill();

  // Red sweet buttons down the front.
  ctx.fillStyle = colors.stripeA;
  ctx.beginPath();
  for (const by of [-0.05, 0.25]) {
    ctx.moveTo(x + 0.08 * r, y + by * r);
    ctx.arc(x, y + by * r, 0.08 * r, 0, Math.PI * 2);
  }
  ctx.fill();
}

function draw(
  ctx: CanvasRenderingContext2D,
  state: WaterCannonState,
  aim: { x: number; y: number },
) {
  const { colors } = theme;

  ctx.fillStyle = colors.background;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  // Booth awning.
  const stripe = WIDTH / 16;
  for (let i = 0; i < 16; i++) {
    ctx.fillStyle = i % 2 === 0 ? colors.stripeA : colors.stripeB;
    ctx.fillRect(i * stripe, 0, stripe, 40);
  }

  for (const rail of RAILS) {
    ctx.fillStyle = colors.wood;
    ctx.fillRect(0, rail.y + rail.radius + 4, WIDTH, 6);
  }

  for (const target of state.targets) drawGingerbreadMan(ctx, target.x, target.y, target.radius);

  ctx.fillStyle = '#4fc3f7';
  for (const shot of state.shots) {
    ctx.beginPath();
    ctx.arc(shot.x, shot.y, 5, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = colors.wood;
  for (const crumb of state.crumbs) {
    ctx.globalAlpha = 1 - crumb.age / CRUMB_LIFE;
    ctx.fillRect(crumb.x - 3, crumb.y - 3, 6, 6);
  }
  ctx.globalAlpha = 1;

  // Cannon, pointing at the aim.
  const angle = Math.atan2(Math.min(aim.y - CANNON.y, -1), aim.x - CANNON.x);
  ctx.save();
  ctx.translate(CANNON.x, CANNON.y);
  ctx.rotate(angle);
  ctx.fillStyle = colors.accent;
  ctx.fillRect(0, -8, 46, 16);
  ctx.restore();
  ctx.fillStyle = colors.surface;
  ctx.beginPath();
  ctx.arc(CANNON.x, CANNON.y, 20, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = colors.text;
  ctx.font = canvasFont('body', 'bold');
  ctx.textAlign = 'left';
  ctx.fillText(`Score ${state.score}`, 16, HEIGHT - 20);
  ctx.textAlign = 'right';
  ctx.fillText(`Water ${state.tank}/${TANK_SIZE}`, WIDTH - 16, HEIGHT - 20);

  if (state.phase === 'over') {
    ctx.fillStyle = colors.background;
    ctx.globalAlpha = 0.8;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    ctx.globalAlpha = 1;
    ctx.textAlign = 'center';
    ctx.fillStyle = colors.accent;
    ctx.font = canvasFont('title', 'bold');
    ctx.fillText(`Tank empty! You scored ${state.score}`, WIDTH / 2, HEIGHT / 2);
    ctx.fillStyle = colors.text;
    ctx.font = canvasFont('body');
    ctx.fillText('Click to play again', WIDTH / 2, HEIGHT / 2 + 40);
  }
}

export const waterCannon: CarnivalGame = {
  id: 'water-cannon',
  name: 'Water Cannon',
  description: 'Soak the targets before your tank runs dry. Faster targets score more.',

  start(canvas) {
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D is not available');
    canvas.width = WIDTH;
    canvas.height = HEIGHT;

    let state = createState();
    let scoreRecorded = false;
    const aim = { x: WIDTH / 2, y: 0 };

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
        fire(state, aim.x, aim.y);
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
        recordScore(waterCannon.id, state.score);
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

export default waterCannon;
