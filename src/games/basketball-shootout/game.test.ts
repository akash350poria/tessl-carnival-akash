import { describe, expect, it } from 'vitest';
import {
  BASKET_POINTS,
  MAX_AIM,
  ROUND_TIME,
  createState,
  hoopOf,
  launchVelocity,
  pointsForBasket,
  release,
  scoreBasket,
  shooterOf,
  startCharge,
  step,
  winner,
  winningScore,
  type PlayerIndex,
  type ShootoutState,
} from './game';

/** Shoots at this aim and power, then lets the ball fly until it has left the lane. */
function shoot(state: ShootoutState, index: PlayerIndex, aim: number, power: number) {
  state.players[index].aim = aim;
  startCharge(state, index);
  state.players[index].power = power;
  release(state, index);
  for (let i = 0; i < 600 && state.players[index].ball; i++) step(state, 1 / 60);
}

describe('basketball shootout', () => {
  it('starts both players with no score, no ball and the full round on the clock', () => {
    const state = createState();
    expect(state.timeLeft).toBe(ROUND_TIME);
    expect(state.phase).toBe('playing');
    for (const player of state.players) {
      expect(player.score).toBe(0);
      expect(player.streak).toBe(0);
      expect(player.ball).toBeNull();
    }
  });

  it('fills the power meter while the key is held, up to full', () => {
    const state = createState();
    startCharge(state, 0);
    step(state, 0.5);
    expect(state.players[0].power).toBeCloseTo(0.5);
    for (let i = 0; i < 20; i++) step(state, 0.05);
    expect(state.players[0].power).toBe(1);
  });

  it('shoots on release from the shooter, up and along the aim', () => {
    const state = createState();
    state.players[1].aim = 0.3;
    startCharge(state, 1);
    expect(release(state, 1)).toBe(true);
    const ball = state.players[1].ball!;
    expect(ball).toMatchObject(shooterOf(state.players[1]));
    expect(ball.vx).toBeGreaterThan(0);
    expect(ball.vy).toBeLessThan(0);
  });

  it('shoots harder with more power', () => {
    const soft = launchVelocity(0.3, 0);
    const hard = launchVelocity(0.3, 1);
    expect(Math.hypot(hard.vx, hard.vy)).toBeGreaterThan(Math.hypot(soft.vx, soft.vy));
  });

  it('cannot shoot without charging, or while the ball is still in the air', () => {
    const state = createState();
    expect(release(state, 0)).toBe(false);
    startCharge(state, 0);
    release(state, 0);
    startCharge(state, 0);
    expect(state.players[0].charging).toBe(false);
    expect(release(state, 0)).toBe(false);
  });

  it('lets both players shoot at the same time', () => {
    const state = createState();
    startCharge(state, 0);
    startCharge(state, 1);
    release(state, 0);
    release(state, 1);
    expect(state.players[0].ball).not.toBeNull();
    expect(state.players[1].ball).not.toBeNull();
  });

  it('turns the aim while a turn key is held, and stops at the edge', () => {
    const state = createState();
    const before = state.players[0].aim;
    state.players[0].turnRight = true;
    step(state, 0.1);
    expect(state.players[0].aim).toBeGreaterThan(before);
    for (let i = 0; i < 100; i++) step(state, 0.05);
    expect(state.players[0].aim).toBe(MAX_AIM);
  });

  it('scores 2 points for a good shot through the hoop', () => {
    const state = createState();
    shoot(state, 0, 0.3, 0.65);
    expect(state.players[0].score).toBe(BASKET_POINTS);
    expect(state.players[0].streak).toBe(1);
    expect(state.players[0].ball).toBeNull();
  });

  it('scores the same shot in the second lane for player 2', () => {
    const state = createState();
    shoot(state, 1, 0.3, 0.65);
    expect(state.players[1].score).toBe(BASKET_POINTS);
    expect(state.players[0].score).toBe(0);
  });

  it('scores nothing for a weak shot, and a miss ends the streak', () => {
    const state = createState();
    state.players[0].streak = 4;
    shoot(state, 0, 0, 0);
    expect(state.players[0].score).toBe(0);
    expect(state.players[0].streak).toBe(0);
  });

  it('bounces a shot that hits the rim instead of going through', () => {
    const state = createState();
    const player = state.players[0];
    const hoop = hoopOf(player);
    // Drop the ball straight onto the front of the rim.
    player.ball = { x: hoop.x - 26, y: hoop.y - 30, vx: 0, vy: 200, scored: false };
    for (let i = 0; i < 10; i++) step(state, 1 / 60);
    expect(player.ball!.vy).toBeLessThan(0);
    expect(player.score).toBe(0);
  });

  it('adds a hot streak bonus point on each basket after three in a row', () => {
    expect([0, 1, 2, 3, 4, 7].map(pointsForBasket)).toEqual([2, 2, 2, 3, 3, 3]);
    const state = createState();
    for (let i = 0; i < 5; i++) shoot(state, 0, 0.3, 0.65);
    expect(state.players[0].score).toBe(2 + 2 + 2 + 3 + 3);
    shoot(state, 0, 0, 0);
    expect(state.players[0].streak).toBe(0);
    scoreBasket(state.players[0]);
    expect(state.players[0].score).toBe(12 + 2);
  });

  it('ends the round after 45 seconds and stops play', () => {
    const state = createState();
    step(state, ROUND_TIME - 1);
    expect(state.phase).toBe('playing');
    step(state, 1);
    expect(state.timeLeft).toBe(0);
    expect(state.phase).toBe('over');
    startCharge(state, 0);
    expect(release(state, 0)).toBe(false);
  });

  it('names the winner, or a draw, and keeps the higher score', () => {
    const state = createState();
    expect(winner(state)).toBe('draw');
    state.players[1].score = 6;
    state.players[0].score = 4;
    expect(winner(state)).toBe(1);
    expect(winningScore(state)).toBe(6);
    state.players[0].score = 9;
    expect(winner(state)).toBe(0);
    expect(winningScore(state)).toBe(9);
  });
});
