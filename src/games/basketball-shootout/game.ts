import { canvasFont, recordScore, theme, type CarnivalGame } from '../../carnival';

const { width: WIDTH, height: HEIGHT } = theme.canvas;

/** How long a round lasts, in seconds. */
export const ROUND_TIME = 45;
export const BASKET_POINTS = 2;
/** Baskets in a row before each further basket scores a bonus point. */
export const STREAK_FOR_BONUS = 3;
export const GRAVITY = 900;
export const BALL_RADIUS = 10;
/** Half the width of the hoop, from its centre to either side of the rim. */
export const RIM_HALF = 26;
const RIM_RADIUS = 3;
const BOUNCE = 0.6;
/** Aim is the angle of the shot from straight up, in radians; positive leans right. */
export const MIN_AIM = -0.2;
export const MAX_AIM = 0.8;
const START_AIM = 0.4;
const AIM_SPEED = 0.8;
/** Seconds of holding the power key to fill the meter. */
export const CHARGE_TIME = 1;
export const MIN_SPEED = 500;
export const MAX_SPEED = 900;

/** Each player has half the canvas: a shooter at the bottom left, a hoop up and to the right. */
const LANE_WIDTH = WIDTH / 2;
const SHOOTER_DX = 90;
const SHOOTER_Y = HEIGHT - 70;
const HOOP_DX = 290;
const HOOP_Y = 180;
const BOARD_DX = HOOP_DX + 34;
const BOARD_TOP = HOOP_Y - 70;
const BOARD_BOTTOM = HOOP_Y + 20;

export interface Ball {
  x: number;
  y: number;
  vx: number;
  vy: number;
  scored: boolean;
}

export interface Player {
  /** Left edge of this player's half of the canvas. */
  laneX: number;
  aim: number;
  /** From 0 to 1, filling while the power key is held. */
  power: number;
  charging: boolean;
  turnLeft: boolean;
  turnRight: boolean;
  ball: Ball | null;
  score: number;
  /** Baskets in a row since the last miss. */
  streak: number;
}

export interface ShootoutState {
  players: [Player, Player];
  timeLeft: number;
  phase: 'playing' | 'over';
}

export type PlayerIndex = 0 | 1;

function createPlayer(laneX: number): Player {
  return {
    laneX,
    aim: START_AIM,
    power: 0,
    charging: false,
    turnLeft: false,
    turnRight: false,
    ball: null,
    score: 0,
    streak: 0,
  };
}

export function createState(): ShootoutState {
  return {
    players: [createPlayer(0), createPlayer(LANE_WIDTH)],
    timeLeft: ROUND_TIME,
    phase: 'playing',
  };
}

export function shooterOf(player: Player) {
  return { x: player.laneX + SHOOTER_DX, y: SHOOTER_Y };
}

export function hoopOf(player: Player) {
  return { x: player.laneX + HOOP_DX, y: HOOP_Y };
}

function boardXOf(player: Player) {
  return player.laneX + BOARD_DX;
}

/** Points for a basket made with `streak` baskets in a row already behind it. */
export function pointsForBasket(streak: number): number {
  return BASKET_POINTS + (streak >= STREAK_FOR_BONUS ? 1 : 0);
}

/** The launch velocity for a shot at this aim and power. */
export function launchVelocity(aim: number, power: number) {
  const speed = MIN_SPEED + (MAX_SPEED - MIN_SPEED) * Math.min(Math.max(power, 0), 1);
  return { vx: Math.sin(aim) * speed, vy: -Math.cos(aim) * speed };
}

/** Starts filling the power meter. Does nothing while the player's ball is in the air. */
export function startCharge(state: ShootoutState, index: PlayerIndex): void {
  const player = state.players[index];
  if (state.phase !== 'playing' || player.ball || player.charging) return;
  player.charging = true;
  player.power = 0;
}

/** Shoots with the power built up so far. Returns false if nothing was shot. */
export function release(state: ShootoutState, index: PlayerIndex): boolean {
  const player = state.players[index];
  if (state.phase !== 'playing' || !player.charging) return false;
  const shooter = shooterOf(player);
  player.ball = {
    x: shooter.x,
    y: shooter.y,
    ...launchVelocity(player.aim, player.power),
    scored: false,
  };
  player.charging = false;
  player.power = 0;
  return true;
}

/** Records a basket, with the streak bonus once the player is on a hot streak. */
export function scoreBasket(player: Player): void {
  player.score += pointsForBasket(player.streak);
  player.streak += 1;
}

/** Bounces the ball off a point, such as the front or back of the rim. */
function bounceOffPoint(ball: Ball, px: number, py: number, radius: number): void {
  const dx = ball.x - px;
  const dy = ball.y - py;
  const distance = Math.hypot(dx, dy);
  const reach = BALL_RADIUS + radius;
  if (distance >= reach || distance === 0) return;
  const nx = dx / distance;
  const ny = dy / distance;
  const along = ball.vx * nx + ball.vy * ny;
  if (along < 0) {
    ball.vx -= (1 + BOUNCE) * along * nx;
    ball.vy -= (1 + BOUNCE) * along * ny;
  }
  ball.x = px + nx * reach;
  ball.y = py + ny * reach;
}

/** Moves one ball by `dt` seconds. Returns 'basket', 'gone' when it has left the lane, or null. */
export function moveBall(player: Player, ball: Ball, dt: number): 'basket' | 'gone' | null {
  const previousY = ball.y;
  const previousX = ball.x;
  ball.vy += GRAVITY * dt;
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;

  const board = boardXOf(player);
  const inBoardHeight = ball.y >= BOARD_TOP && ball.y <= BOARD_BOTTOM;
  if (
    inBoardHeight &&
    ball.vx > 0 &&
    previousX + BALL_RADIUS <= board &&
    ball.x + BALL_RADIUS > board
  ) {
    ball.x = board - BALL_RADIUS;
    ball.vx = -ball.vx * BOUNCE;
  }

  const hoop = hoopOf(player);
  bounceOffPoint(ball, hoop.x - RIM_HALF, hoop.y, RIM_RADIUS);
  bounceOffPoint(ball, hoop.x + RIM_HALF, hoop.y, RIM_RADIUS);

  const throughHoop = Math.abs(ball.x - hoop.x) < RIM_HALF - RIM_RADIUS;
  if (!ball.scored && ball.vy > 0 && previousY < hoop.y && ball.y >= hoop.y && throughHoop) {
    ball.scored = true;
    return 'basket';
  }

  const offLane =
    ball.x < player.laneX - BALL_RADIUS || ball.x > player.laneX + LANE_WIDTH + BALL_RADIUS;
  if (ball.y > HEIGHT + BALL_RADIUS || offLane) return 'gone';
  return null;
}

function stepPlayer(player: Player, dt: number): void {
  const turn = (player.turnRight ? 1 : 0) - (player.turnLeft ? 1 : 0);
  player.aim = Math.min(Math.max(player.aim + turn * AIM_SPEED * dt, MIN_AIM), MAX_AIM);
  if (player.charging) player.power = Math.min(player.power + dt / CHARGE_TIME, 1);

  const ball = player.ball;
  if (!ball) return;
  const result = moveBall(player, ball, dt);
  if (result === 'basket') scoreBasket(player);
  if (result === 'gone') {
    if (!ball.scored) player.streak = 0;
    player.ball = null;
  }
}

/** Advances the round by `dt` seconds. */
export function step(state: ShootoutState, dt: number): void {
  if (state.phase !== 'playing') return;
  for (const player of state.players) stepPlayer(player, dt);
  state.timeLeft = Math.max(state.timeLeft - dt, 0);
  if (state.timeLeft === 0) state.phase = 'over';
}

/** The winning player, or 'draw' when the scores are level. */
export function winner(state: ShootoutState): PlayerIndex | 'draw' {
  const [one, two] = state.players;
  if (one.score === two.score) return 'draw';
  return one.score > two.score ? 0 : 1;
}

/** The score the carnival's score board keeps for a round: the higher of the two. */
export function winningScore(state: ShootoutState): number {
  return Math.max(state.players[0].score, state.players[1].score);
}

/** The keys each player uses, by `KeyboardEvent.code`. */
export const CONTROLS = [
  { left: 'KeyA', right: 'KeyD', shoot: 'KeyW' },
  { left: 'ArrowLeft', right: 'ArrowRight', shoot: 'ArrowUp' },
] as const;

const PLAYER_COLORS = [theme.colors.water, theme.colors.danger] as const;

function drawLantern(ctx: CanvasRenderingContext2D, x: number, y: number) {
  const { colors } = theme;
  ctx.strokeStyle = colors.muted;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x, y - 14);
  ctx.lineTo(x, y - 8);
  ctx.stroke();
  ctx.fillStyle = colors.stripeA;
  ctx.beginPath();
  ctx.ellipse(x, y, 7, 9, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = colors.accent;
  ctx.fillRect(x - 4, y - 10, 8, 2);
  ctx.fillRect(x - 4, y + 8, 8, 2);
}

function drawLane(ctx: CanvasRenderingContext2D, player: Player, index: PlayerIndex) {
  const { colors } = theme;
  const hoop = hoopOf(player);
  const board = boardXOf(player);

  // Backboard, with paper lanterns hanging from the top and snow along it.
  ctx.fillStyle = colors.stripeB;
  ctx.fillRect(board, BOARD_TOP, 10, BOARD_BOTTOM - BOARD_TOP);
  ctx.fillStyle = colors.wood;
  ctx.fillRect(board + 10, BOARD_TOP, 6, HEIGHT - BOARD_TOP);
  ctx.fillStyle = colors.text;
  ctx.beginPath();
  ctx.ellipse(board + 8, BOARD_TOP, 12, 4, 0, Math.PI, 0);
  ctx.fill();
  drawLantern(ctx, board - 20, BOARD_TOP + 4);
  drawLantern(ctx, board - 48, BOARD_TOP + 12);

  // Net and rim.
  ctx.strokeStyle = colors.muted;
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let i = 0; i <= 4; i++) {
    const top = hoop.x - RIM_HALF + (i * RIM_HALF) / 2;
    const bottom = hoop.x - RIM_HALF / 2 + (i * RIM_HALF) / 4;
    ctx.moveTo(top, hoop.y);
    ctx.lineTo(bottom, hoop.y + 30);
  }
  ctx.stroke();
  ctx.strokeStyle = colors.stripeA;
  ctx.lineWidth = RIM_RADIUS * 2;
  ctx.beginPath();
  ctx.moveTo(hoop.x - RIM_HALF, hoop.y);
  ctx.lineTo(board, hoop.y);
  ctx.stroke();

  // Shooter's spot, aim arrow and power meter.
  const shooter = shooterOf(player);
  const color = PLAYER_COLORS[index];
  ctx.fillStyle = color;
  ctx.fillRect(shooter.x - 24, shooter.y + BALL_RADIUS + 4, 48, 6);
  if (!player.ball) {
    ctx.strokeStyle = color;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(shooter.x, shooter.y);
    ctx.lineTo(shooter.x + Math.sin(player.aim) * 50, shooter.y - Math.cos(player.aim) * 50);
    ctx.stroke();
    drawBall(ctx, shooter.x, shooter.y);
  }
  ctx.fillStyle = colors.surface;
  ctx.fillRect(shooter.x - 60, shooter.y - 40, 12, 60);
  ctx.fillStyle = colors.accent;
  const filled = 60 * player.power;
  ctx.fillRect(shooter.x - 60, shooter.y + 20 - filled, 12, filled);

  if (player.ball) drawBall(ctx, player.ball.x, player.ball.y);

  ctx.fillStyle = color;
  ctx.font = canvasFont('body', 'bold');
  ctx.textAlign = 'left';
  ctx.fillText(`Player ${index + 1}: ${player.score}`, player.laneX + 16, 72);
  if (player.streak >= STREAK_FOR_BONUS) {
    ctx.fillStyle = colors.accent;
    ctx.font = canvasFont('small', 'bold');
    ctx.fillText(`Hot streak x${player.streak}!`, player.laneX + 16, 94);
  }
}

function drawBall(ctx: CanvasRenderingContext2D, x: number, y: number) {
  const { colors } = theme;
  ctx.fillStyle = colors.accent;
  ctx.beginPath();
  ctx.arc(x, y, BALL_RADIUS, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = colors.wood;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(x - BALL_RADIUS, y);
  ctx.lineTo(x + BALL_RADIUS, y);
  ctx.moveTo(x, y - BALL_RADIUS);
  ctx.lineTo(x, y + BALL_RADIUS);
  ctx.stroke();
}

function draw(ctx: CanvasRenderingContext2D, state: ShootoutState, time: number) {
  const { colors } = theme;

  ctx.fillStyle = colors.background;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  // Falling snow.
  ctx.fillStyle = colors.text;
  ctx.globalAlpha = 0.6;
  for (let i = 0; i < 40; i++) {
    const x = (i * 97 + Math.sin(time / 1000 + i) * 12 + WIDTH) % WIDTH;
    const y = (i * 53 + (time / 1000) * (20 + (i % 5) * 6)) % HEIGHT;
    ctx.fillRect(x, y, 2, 2);
  }
  ctx.globalAlpha = 1;

  // Booth awning and the line between the two lanes.
  const stripe = WIDTH / 16;
  for (let i = 0; i < 16; i++) {
    ctx.fillStyle = i % 2 === 0 ? colors.stripeA : colors.stripeB;
    ctx.fillRect(i * stripe, 0, stripe, 40);
  }
  ctx.fillStyle = colors.surface;
  ctx.fillRect(LANE_WIDTH - 2, 40, 4, HEIGHT - 40);
  ctx.fillStyle = colors.wood;
  ctx.fillRect(0, HEIGHT - 30, WIDTH, 30);

  state.players.forEach((player, index) => drawLane(ctx, player, index as PlayerIndex));

  ctx.fillStyle = colors.text;
  ctx.font = canvasFont('body', 'bold');
  ctx.textAlign = 'center';
  ctx.fillText(`${Math.ceil(state.timeLeft)}s`, WIDTH / 2, 72);
  ctx.font = canvasFont('small');
  ctx.fillText('P1: A / D aim, hold W', WIDTH / 4, HEIGHT - 10);
  ctx.fillText('P2: ← / → aim, hold ↑', (WIDTH * 3) / 4, HEIGHT - 10);

  if (state.phase === 'over') {
    ctx.fillStyle = colors.background;
    ctx.globalAlpha = 0.8;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    ctx.globalAlpha = 1;
    ctx.textAlign = 'center';
    const result = winner(state);
    ctx.fillStyle = result === 'draw' ? colors.accent : PLAYER_COLORS[result];
    ctx.font = canvasFont('title', 'bold');
    ctx.fillText(
      result === 'draw' ? "It's a draw!" : `Player ${result + 1} wins!`,
      WIDTH / 2,
      HEIGHT / 2 - 20,
    );
    ctx.fillStyle = colors.text;
    ctx.font = canvasFont('body');
    const [one, two] = state.players;
    ctx.fillText(`Player 1: ${one.score}   Player 2: ${two.score}`, WIDTH / 2, HEIGHT / 2 + 20);
    ctx.fillText('Press Space or click to play again', WIDTH / 2, HEIGHT / 2 + 56);
  }
}

export const basketballShootout: CarnivalGame = {
  id: 'basketball-shootout',
  name: 'Basketball Shootout',
  description: 'Two players, one keyboard, 45 seconds: sink the most baskets under the lanterns.',

  start(canvas) {
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D is not available');
    canvas.width = WIDTH;
    canvas.height = HEIGHT;

    let state = createState();
    let scoreRecorded = false;

    const restart = () => {
      state = createState();
      scoreRecorded = false;
    };

    const onKey = (event: KeyboardEvent) => {
      const down = event.type === 'keydown';
      if (state.phase === 'over') {
        if (down && (event.code === 'Space' || event.code === 'Enter')) {
          event.preventDefault();
          restart();
        }
        return;
      }
      CONTROLS.forEach((keys, index) => {
        const player = state.players[index];
        if (event.code === keys.left) player.turnLeft = down;
        else if (event.code === keys.right) player.turnRight = down;
        else if (event.code === keys.shoot) {
          if (down) startCharge(state, index as PlayerIndex);
          else release(state, index as PlayerIndex);
        } else return;
        // Keep the arrow keys from scrolling the page.
        event.preventDefault();
      });
    };
    const onDown = () => {
      if (state.phase === 'over') restart();
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('keyup', onKey);
    canvas.addEventListener('pointerdown', onDown);

    let frame = 0;
    let last = performance.now();
    const loop = (time: number) => {
      // Cap the step so a background tab doesn't teleport everything.
      const dt = Math.min((time - last) / 1000, 0.05);
      last = time;
      step(state, dt);
      if (state.phase === 'over' && !scoreRecorded) {
        recordScore(basketballShootout.id, winningScore(state));
        scoreRecorded = true;
      }
      draw(ctx, state, time);
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('keyup', onKey);
      canvas.removeEventListener('pointerdown', onDown);
    };
  },
};

export default basketballShootout;
