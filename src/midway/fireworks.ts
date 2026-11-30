/**
 * Fireworks over the midway: a countdown that runs round every 30 seconds,
 * and a hanabi show in the sky each time it reaches zero. Shells climb from
 * the bottom of the sky and burst into one of several shapes, in waves, with
 * a bigger finale at the end. Plain functions with no canvas or DOM, so
 * Vitest can run them.
 */

/** Seconds from one fireworks show to the next. */
export const COUNTDOWN = 30;
/** How long, in seconds, a spark glows before it fades out, unless its shell says otherwise. */
export const SPARK_LIFE = 1.6;
/** How fast sparks fall, in sky heights per second, per second. */
export const GRAVITY = 0.12;
/** The most sparks alive at once, so the show stays fast on a slow laptop. */
export const MAX_SPARKS = 500;
/** Seconds a shell takes to climb from the bottom of the sky to where it bursts. */
export const RISE = 1.1;
/** How many waves of shells go up before the finale. */
export const WAVES = 3;
/** Shells in each wave. */
export const WAVE_SHELLS = 3;
/** Seconds from one wave to the next. */
export const WAVE_GAP = 1.6;
/** Seconds between the shells of one wave. */
export const WAVE_STAGGER = 0.3;
/** Shells in the finale volley. */
export const FINALE_SHELLS = 8;
/** Seconds between the shells of the finale. */
export const FINALE_STAGGER = 0.1;
/** How far through its life a crackle spark starts to flicker white. */
export const CRACKLE_AT = 0.55;

export interface Countdown {
  /** Seconds until the next show, from COUNTDOWN down to 0. */
  left: number;
}

export function createCountdown(): Countdown {
  return { left: COUNTDOWN };
}

/**
 * Runs the countdown on by `dt` seconds. Returns how many times it reached
 * zero, starting again from COUNTDOWN each time.
 */
export function updateCountdown(countdown: Countdown, dt: number): number {
  countdown.left -= dt;
  let shows = 0;
  while (countdown.left <= 0) {
    countdown.left += COUNTDOWN;
    shows += 1;
  }
  return shows;
}

/** The whole seconds the countdown shows, from COUNTDOWN down to 1. */
export function secondsLeft(countdown: Countdown): number {
  return Math.min(COUNTDOWN, Math.max(1, Math.ceil(countdown.left)));
}

/** The kinds of shell a show mixes. */
export type ShellKind = 'peony' | 'kiku' | 'willow' | 'ring' | 'crackle' | 'tree';
export const SHELL_KINDS: readonly ShellKind[] = [
  'peony',
  'kiku',
  'willow',
  'ring',
  'crackle',
  'tree',
];

/** The colours a show draws with. */
export interface FireworkColors {
  /** Bright festival colours for peony, kiku, ring and crackle shells. */
  festival: readonly string[];
  /** Willow sparks. */
  willow: string;
  /** The Christmas tree. */
  tree: string;
  /** The star on top of the tree. */
  star: string;
  /** The flickers a crackle shell ends in. */
  crackle: string;
}

export interface Spark {
  /** Where its shell burst: across the view, from 0 to 1. */
  x: number;
  /** Where its shell burst: down the sky, from 0 at the top to 1 at the horizon. */
  y: number;
  /** How far it has flown from there, in sky heights, so every burst keeps its shape. */
  dx: number;
  dy: number;
  /** Sky heights per second. */
  vx: number;
  vy: number;
  /** Seconds since its shell burst. */
  age: number;
  /** Seconds it glows before it burns out. */
  life: number;
  /** How quickly it slows, per second. */
  drag: number;
  /** How fast it falls, in sky heights per second, per second. */
  gravity: number;
  /** How long a trail it leaves, in seconds of flight. */
  trail: number;
  color: string;
  /** The colour it flickers in at the end of its life, for crackle shells. */
  crackle?: string;
  /** From 0 to 1, so crackle sparks flicker out of step. */
  seed: number;
}

export interface Shell {
  kind: ShellKind;
  /** Across the view, from 0 to 1. */
  x: number;
  /** Where it bursts: down the sky, from 0 at the top to 1 at the horizon. */
  y: number;
  /** Seconds since it was launched; below 0 while it waits its turn. */
  age: number;
  color: string;
}

export interface Fireworks {
  shells: Shell[];
  sparks: Spark[];
}

export function createFireworks(): Fireworks {
  return { shells: [], sparks: [] };
}

/** One shell in a show's running order. */
export interface PlannedShell {
  /** Seconds from the start of the show to its launch. */
  at: number;
  kind: ShellKind;
  x: number;
  y: number;
}

/** Shuffles `items` in place. */
function shuffle<T>(items: T[], random: () => number): T[] {
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [items[i], items[j]] = [items[j], items[i]];
  }
  return items;
}

/**
 * The running order of one show: WAVES waves of WAVE_SHELLS shells, then a
 * finale volley of FINALE_SHELLS. Every kind of shell goes up at least once;
 * the rest are picked at random.
 */
export function planShow(random: () => number): PlannedShell[] {
  const total = WAVES * WAVE_SHELLS + FINALE_SHELLS;
  const kinds = [...SHELL_KINDS];
  while (kinds.length < total) kinds.push(SHELL_KINDS[Math.floor(random() * SHELL_KINDS.length)]);
  shuffle(kinds, random);
  const times: number[] = [];
  for (let w = 0; w < WAVES; w++) {
    for (let s = 0; s < WAVE_SHELLS; s++) times.push(w * WAVE_GAP + s * WAVE_STAGGER);
  }
  const finale = WAVES * WAVE_GAP;
  for (let s = 0; s < FINALE_SHELLS; s++) times.push(finale + s * FINALE_STAGGER);
  return times.map((at, i) => ({
    at,
    kind: kinds[i],
    x: 0.12 + random() * 0.76,
    y: 0.22 + random() * 0.35,
  }));
}

/** Seconds from the start of a show until its last shell bursts. */
export function showLength(plan: readonly PlannedShell[]): number {
  return Math.max(...plan.map((shell) => shell.at)) + RISE;
}

/** Sends a show's shells up, each waiting its turn to launch. */
export function launchShow(fireworks: Fireworks, colors: FireworkColors, random: () => number) {
  for (const planned of planShow(random)) {
    fireworks.shells.push({
      kind: planned.kind,
      x: planned.x,
      y: planned.y,
      age: -planned.at,
      color: colors.festival[Math.floor(random() * colors.festival.length)],
    });
  }
}

/**
 * Where a climbing shell is, down the sky from 0 at the top to 1 at the
 * horizon, slowing as it nears its burst. Undefined before it launches and
 * once it has burst.
 */
export function shellHeight(shell: Shell): number | undefined {
  if (shell.age < 0 || shell.age >= RISE) return undefined;
  const t = shell.age / RISE;
  const eased = 1 - (1 - t) * (1 - t);
  return 1 + (shell.y - 1) * eased;
}

interface SparkStyle {
  life: number;
  drag: number;
  gravity: number;
  trail: number;
}

const STYLES: Record<ShellKind, SparkStyle> = {
  peony: { life: SPARK_LIFE, drag: 1.5, gravity: GRAVITY, trail: 0.08 },
  kiku: { life: 1.9, drag: 1.2, gravity: GRAVITY, trail: 0.3 },
  willow: { life: 3.2, drag: 2, gravity: 0.1, trail: 0.6 },
  ring: { life: SPARK_LIFE, drag: 1.5, gravity: 0.08, trail: 0.08 },
  crackle: { life: 1.8, drag: 1.8, gravity: GRAVITY, trail: 0.06 },
  tree: { life: 2.2, drag: 3, gravity: 0.015, trail: 0.04 },
};

/** How many sparks each kind of shell throws out. */
export const SHELL_SPARKS: Record<ShellKind, number> = {
  peony: 36,
  kiku: 40,
  willow: 32,
  ring: 32,
  crackle: 36,
  tree: 0, // the tree's sparks come from its shape; see treeShape
};

/**
 * The points of a Christmas tree, in sky heights from where its shell burst:
 * a triangle of three tiers with a trunk, and a five-pointed star on top.
 */
export function treeShape(size = 0.14): { tree: [number, number][]; star: [number, number][] } {
  // Each tier, in sizes from the middle: where it starts, where its base is, and half its width.
  const tiers = [
    { top: -1, bottom: -0.3, half: 0.35 },
    { top: -0.6, bottom: 0.25, half: 0.55 },
    { top: -0.15, bottom: 0.8, half: 0.75 },
  ];
  const steps = 6;
  const tree: [number, number][] = [];
  for (const { top, bottom, half } of tiers) {
    tree.push([0, top * size]);
    for (let s = 1; s <= steps; s++) {
      const f = s / steps;
      const y = (top + (bottom - top) * f) * size;
      tree.push([-half * f * size, y], [half * f * size, y]);
    }
    for (let s = 1; s < steps; s++)
      tree.push([(-half + (2 * half * s) / steps) * size, bottom * size]);
  }
  tree.push([0, 0.9 * size], [0, 1.0 * size]);
  const star: [number, number][] = [[0, -1.15 * size]];
  for (let p = 0; p < 5; p++) {
    const angle = -Math.PI / 2 + (p / 5) * Math.PI * 2;
    star.push([Math.cos(angle) * 0.12 * size, (-1.15 + Math.sin(angle) * 0.12) * size]);
  }
  return { tree, star };
}

/** The sparks a shell throws out when it bursts, in the shape of its kind. */
export function burstShell(shell: Shell, colors: FireworkColors, random: () => number): Spark[] {
  const style = STYLES[shell.kind];
  const sparks: Spark[] = [];
  const add = (vx: number, vy: number, color: string, crackle?: string) =>
    sparks.push({
      x: shell.x,
      y: shell.y,
      dx: 0,
      dy: 0,
      vx,
      vy,
      age: 0,
      ...style,
      color,
      crackle,
      seed: random(),
    });

  if (shell.kind === 'tree') {
    // Each spark flies out just fast enough for drag to stop it on its place in the tree.
    const { tree, star } = treeShape();
    for (const [ox, oy] of tree) add(ox * style.drag, oy * style.drag, colors.tree);
    for (const [ox, oy] of star) add(ox * style.drag, oy * style.drag, colors.star);
    return sparks;
  }

  const count = SHELL_SPARKS[shell.kind];
  const power = 0.25 + random() * 0.1;
  // A ring is a circle seen at a slant: flattened, then tipped a little.
  const tilt = (random() - 0.5) * 0.8;
  for (let s = 0; s < count; s++) {
    const angle = (s / count) * Math.PI * 2 + random() * 0.2;
    if (shell.kind === 'ring') {
      const rx = Math.cos(angle) * power;
      const ry = Math.sin(angle) * power * 0.35;
      add(
        rx * Math.cos(tilt) - ry * Math.sin(tilt),
        rx * Math.sin(tilt) + ry * Math.cos(tilt),
        shell.color,
      );
      continue;
    }
    const speed = power * (0.7 + random() * 0.3);
    const vx = Math.cos(angle) * speed;
    const vy = Math.sin(angle) * speed;
    if (shell.kind === 'willow') add(vx * 0.8, vy * 0.8, colors.willow);
    else if (shell.kind === 'crackle') add(vx, vy, shell.color, colors.crackle);
    else add(vx, vy, shell.color);
  }
  return sparks;
}

/** Adds as many of `more` as fit under MAX_SPARKS. Returns how many it added. */
export function addSparks(sparks: Spark[], more: readonly Spark[]): number {
  const room = Math.max(0, MAX_SPARKS - sparks.length);
  const added = more.slice(0, room);
  sparks.push(...added);
  return added.length;
}

/** How bright a spark is, from 1 as it bursts to 0 when it has burnt out. */
export function sparkGlow(spark: Spark): number {
  if (spark.age < 0) return 0;
  const glow = Math.max(0, 1 - spark.age / spark.life);
  if (spark.crackle && spark.age >= spark.life * CRACKLE_AT) {
    // Small white flickers: on and off, each spark out of step with the rest.
    const on = Math.floor(spark.age * 18 + spark.seed * 10) % 2 === 0;
    return on ? Math.min(1, glow * 2) : 0;
  }
  return glow;
}

/** The colour a spark glows in now. */
export function sparkColor(spark: Spark): string {
  if (spark.crackle && spark.age >= spark.life * CRACKLE_AT) return spark.crackle;
  return spark.color;
}

/**
 * Moves the sparks on by `dt` seconds: outwards, slowing and falling as they
 * fade. Removes the sparks that have burnt out.
 */
export function updateSparks(sparks: Spark[], dt: number) {
  for (const spark of sparks) {
    spark.age += dt;
    const drag = Math.exp(-dt * spark.drag);
    spark.vx *= drag;
    spark.vy = spark.vy * drag + spark.gravity * dt;
    spark.dx += spark.vx * dt;
    spark.dy += spark.vy * dt;
  }
  sparks.splice(0, sparks.length, ...sparks.filter((s) => s.age < s.life));
}

/**
 * Runs the show on by `dt` seconds: climbs the shells, bursts the ones that
 * have reached the top of their climb, and moves the sparks.
 */
export function updateFireworks(
  fireworks: Fireworks,
  dt: number,
  colors: FireworkColors,
  random: () => number,
) {
  updateSparks(fireworks.sparks, dt);
  const climbing: Shell[] = [];
  for (const shell of fireworks.shells) {
    shell.age += dt;
    if (shell.age >= RISE) addSparks(fireworks.sparks, burstShell(shell, colors, random));
    else climbing.push(shell);
  }
  fireworks.shells.splice(0, fireworks.shells.length, ...climbing);
}
