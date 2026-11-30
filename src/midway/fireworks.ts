/**
 * Fireworks over the midway: a countdown that runs round every 30 seconds,
 * and a burst of fireworks in the sky each time it reaches zero. Plain
 * functions with no canvas or DOM, so Vitest can run them.
 */

/** Seconds from one fireworks show to the next. */
export const COUNTDOWN = 30;
/** How many fireworks go up each time the countdown reaches zero. */
export const BURSTS = 5;
/** Sparks thrown out by each firework. */
export const SPARKS = 28;
/** How long, in seconds, a spark glows before it fades out. */
export const SPARK_LIFE = 1.6;
/** How fast sparks fall, in sky heights per second, per second. */
export const GRAVITY = 0.12;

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

export interface Spark {
  /** Where its firework burst: across the view, from 0 to 1. */
  x: number;
  /** Where its firework burst: down the sky, from 0 at the top to 1 at the horizon. */
  y: number;
  /** How far it has flown from there, in sky heights, so every burst stays round. */
  dx: number;
  dy: number;
  /** Sky heights per second. */
  vx: number;
  vy: number;
  /** Seconds since its firework burst; it starts late while the rocket climbs. */
  age: number;
  color: string;
}

/**
 * A show of BURSTS fireworks, each a ring of sparks somewhere in the sky,
 * going off one after another rather than all at once.
 */
export function launchShow(colors: readonly string[], random: () => number): Spark[] {
  const sparks: Spark[] = [];
  for (let b = 0; b < BURSTS; b++) {
    const x = 0.15 + random() * 0.7;
    const y = 0.2 + random() * 0.45;
    const color = colors[Math.floor(random() * colors.length)];
    const power = 0.25 + random() * 0.1;
    const delay = b * 0.35;
    for (let s = 0; s < SPARKS; s++) {
      const angle = (s / SPARKS) * Math.PI * 2 + random() * 0.2;
      const speed = power * (0.7 + random() * 0.3);
      sparks.push({
        x,
        y,
        dx: 0,
        dy: 0,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        age: -delay,
        color,
      });
    }
  }
  return sparks;
}

/** How bright a spark is, from 1 as it bursts to 0 when it has burnt out. */
export function sparkGlow(spark: Spark): number {
  if (spark.age < 0) return 0;
  return Math.max(0, 1 - spark.age / SPARK_LIFE);
}

/**
 * Moves the sparks on by `dt` seconds: outwards, slowing and falling as they
 * fade. Removes the sparks that have burnt out.
 */
export function updateSparks(sparks: Spark[], dt: number) {
  for (const spark of sparks) {
    spark.age += dt;
    if (spark.age < 0) continue;
    const drag = Math.exp(-dt * 1.5);
    spark.vx *= drag;
    spark.vy = spark.vy * drag + GRAVITY * dt;
    spark.dx += spark.vx * dt;
    spark.dy += spark.vy * dt;
  }
  sparks.splice(0, sparks.length, ...sparks.filter((s) => s.age < SPARK_LIFE));
}
