import { describe, expect, it } from 'vitest';
import { theme } from '../../carnival';
import {
  BASE_DROP_GAP,
  BASE_FALL_SPEED,
  BASKET_SPEED,
  BASKET_WIDTH,
  BASKET_Y,
  ITEMS,
  LIVES,
  MIN_DROP_GAP,
  ROUND_SECONDS,
  catchItem,
  createState,
  drop,
  dropGap,
  fallSpeed,
  isCaught,
  moveBasketTo,
  pickKind,
  seededRandom,
  step,
  type Item,
  type ItemKind,
} from './game';

const { width: WIDTH } = theme.canvas;

const itemAt = (kind: ItemKind, x: number, y: number): Item => ({ kind, x, y, speed: 100 });

describe('present catch', () => {
  it('starts with three lives, no score and nothing falling', () => {
    const state = createState(seededRandom(1));
    expect(state.lives).toBe(LIVES);
    expect(state.score).toBe(0);
    expect(state.items).toHaveLength(0);
    expect(state.phase).toBe('playing');
  });

  it('scores 1 for a small present, 3 for a big one and 10 for a gold one', () => {
    const state = createState();
    catchItem(state, itemAt('small', 0, 0));
    expect(state.score).toBe(1);
    catchItem(state, itemAt('big', 0, 0));
    expect(state.score).toBe(4);
    catchItem(state, itemAt('gold', 0, 0));
    expect(state.score).toBe(14);
    expect(state.lives).toBe(LIVES);
  });

  it('takes 5 points and a life for coal, but never drops below 0', () => {
    const state = createState();
    state.score = 12;
    catchItem(state, itemAt('coal', 0, 0));
    expect(state.score).toBe(7);
    expect(state.lives).toBe(LIVES - 1);
    catchItem(state, itemAt('coal', 0, 0));
    expect(state.score).toBe(2);
    expect(state.phase).toBe('playing');
    catchItem(state, itemAt('coal', 0, 0));
    expect(state.score).toBe(0);
    expect(state.lives).toBe(0);
    expect(state.phase).toBe('over');
  });

  it('picks gold rarely, then coal, big and small presents', () => {
    expect(pickKind(0)).toBe('gold');
    expect(pickKind(0.1)).toBe('coal');
    expect(pickKind(0.3)).toBe('big');
    expect(pickKind(0.9)).toBe('small');
  });

  it('drops the same items for the same seed', () => {
    const kinds = (seed: number) => {
      const state = createState(seededRandom(seed));
      return Array.from({ length: 20 }, () => drop(state).kind);
    };
    expect(kinds(42)).toEqual(kinds(42));
    expect(new Set(kinds(42)).size).toBeGreaterThan(1);
  });

  it('drops items from under the sleigh', () => {
    const state = createState(seededRandom(3));
    state.sleighX = 222;
    expect(drop(state).x).toBe(222);
  });

  it('drops presents faster and more often as the round goes on', () => {
    expect(fallSpeed(0)).toBe(BASE_FALL_SPEED);
    expect(fallSpeed(30)).toBeGreaterThan(fallSpeed(10));
    expect(dropGap(0)).toBe(BASE_DROP_GAP);
    expect(dropGap(30)).toBeLessThan(dropGap(0));
    expect(dropGap(ROUND_SECONDS * 10)).toBe(MIN_DROP_GAP);

    const state = createState(seededRandom(5));
    state.elapsed = 40;
    expect(drop(state).speed).toBe(fallSpeed(40));
  });

  it('catches an item that reaches the basket, and lets one beside it fall past', () => {
    const r = ITEMS.small.radius;
    expect(isCaught(itemAt('small', 400, BASKET_Y - r), 400)).toBe(true);
    expect(isCaught(itemAt('small', 400 + BASKET_WIDTH, BASKET_Y), 400)).toBe(false);
    expect(isCaught(itemAt('small', 400, BASKET_Y - r - 20), 400)).toBe(false);
  });

  it('scores a present that falls into the basket during a step', () => {
    const state = createState(seededRandom(1));
    state.nextDrop = 99;
    state.items.push(itemAt('big', state.basketX, BASKET_Y - ITEMS.big.radius - 5));
    step(state, 0.1);
    expect(state.score).toBe(3);
    expect(state.items).toHaveLength(0);
  });

  it('forgets an item that falls off the bottom', () => {
    const state = createState(seededRandom(1));
    state.nextDrop = 99;
    state.items.push(itemAt('coal', 20, theme.canvas.height + 5));
    step(state, 0.1);
    expect(state.items).toHaveLength(0);
    expect(state.lives).toBe(LIVES);
  });

  it('drops an item when the gap runs out', () => {
    const state = createState(seededRandom(1));
    step(state, BASE_DROP_GAP + 0.01);
    expect(state.items).toHaveLength(1);
  });

  it('moves the basket with the keys and keeps it on screen', () => {
    const state = createState();
    state.nextDrop = 99;
    state.basketDir = 1;
    step(state, 0.1);
    expect(state.basketX).toBeCloseTo(WIDTH / 2 + BASKET_SPEED * 0.1);
    for (let i = 0; i < 50; i++) step(state, 0.05);
    expect(state.basketX).toBe(WIDTH - BASKET_WIDTH / 2);
  });

  it('follows the pointer, but not off screen', () => {
    const state = createState();
    moveBasketTo(state, 300);
    expect(state.basketX).toBe(300);
    moveBasketTo(state, -50);
    expect(state.basketX).toBe(BASKET_WIDTH / 2);
  });

  it('ends the round after 60 seconds', () => {
    const state = createState(seededRandom(9));
    state.elapsed = ROUND_SECONDS - 0.1;
    step(state, 0.05);
    expect(state.phase).toBe('playing');
    step(state, 0.1);
    expect(state.phase).toBe('over');
  });

  it('stops once the round is over', () => {
    const state = createState(seededRandom(1));
    state.phase = 'over';
    state.items.push(itemAt('small', 100, 100));
    step(state, 1);
    expect(state.items[0].y).toBe(100);
    expect(state.elapsed).toBe(0);
  });
});
