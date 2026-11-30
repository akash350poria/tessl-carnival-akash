/**
 * How the midway's lanterns glow. Plain functions with no canvas, so Vitest
 * can run them.
 */

/**
 * How brightly a lantern glows at time `t` seconds, round 1: a gentle, uneven
 * flicker, out of step with its neighbours by `phase`. With reduced motion
 * (`calm`) every lantern holds a steady glow.
 */
export function lanternFlicker(t: number, phase: number, calm: boolean): number {
  if (calm) return 1;
  return 1 + Math.sin(t * 5.3 + phase) * 0.06 + Math.sin(t * 11.7 + phase * 2.3) * 0.04;
}

/** Every third string of lanterns is a Christmas one, red and green. */
export function isChristmasString(n: number): boolean {
  return n % 3 === 1;
}
