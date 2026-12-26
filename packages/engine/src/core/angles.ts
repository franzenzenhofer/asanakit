import { snap } from './snap.js';

const DEG_PER_RAD = 180 / Math.PI;
const HALF_TURN = 180;
export const FULL_TURN = 360;

export const degToRad = (deg: number): number => deg / DEG_PER_RAD;

export const radToDeg = (rad: number): number => rad * DEG_PER_RAD;

/** Wrap an angle into the half-open range (-180, 180]. */
export const normalizeDeg = (deg: number): number => {
  const wrapped = ((deg % FULL_TURN) + FULL_TURN) % FULL_TURN;
  return wrapped > HALF_TURN ? wrapped - FULL_TURN : wrapped;
};

/** Far below anything drawn, and just above the noise of the solver, which is some millionths of a degree. */
const STEPS_PER_DEG = 1e5;

/**
 * An angle that came out of a calculation, fit to be written into a file: 90 and not
 * 89.99999999999999, in (-180, 180]. Snapped twice because wrapping leaves float dust behind.
 */
export const tidyDeg = (deg: number): number => snap(normalizeDeg(snap(deg, STEPS_PER_DEG)), STEPS_PER_DEG);
