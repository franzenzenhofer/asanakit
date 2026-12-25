/** How far a pull gets: to its target, or as near to it as the body and the floor allow. */
import { add3, dot3, len3, scale3, sub3, type Vec3 } from '../core/vec3.js';

/** What rounding in the last bits may add to an angle or a height. */
export const NOISE = 1e-6;

/** Halvings of a way that is not free to its end: the last is under 2 percent of it. */
const HALVINGS = 6;

const AXES: readonly Vec3[] = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];

export interface Reached<T> {
  readonly at: T;
  /** The share of the way that was free, from 0 to 1. */
  readonly share: number;
}

/** The farthest that can be gone of a way from `start`. `at` says where a share of the way leads, or null if it is blocked there. */
export const farthest = <T>(start: T, at: (share: number) => T | null): Reached<T> => {
  const whole = at(1);
  if (whole !== null) return { at: whole, share: 1 };
  let best: Reached<T> = { at: start, share: 0 };
  let blocked = 1;
  for (let i = 0; i < HALVINGS; i += 1) {
    const share = (best.share + blocked) / 2;
    const next = at(share);
    if (next === null) blocked = share;
    else best = { at: next, share };
  }
  return best;
};

export interface Way<T> {
  readonly pointOf: (at: T) => Vec3;
  readonly advance: (at: T, target: Vec3) => Reached<T>;
}

/**
 * From `start` toward the target. Where the way is blocked, the rest of it is tried along each axis of the room, so that a hand
 * slides along the floor and an arm along the end of its range.
 */
export const towardTarget = <T>(start: T, target: Vec3, { pointOf, advance }: Way<T>): T => {
  const first = advance(start, target);
  if (first.share === 1) return first.at;
  return AXES.reduce((at, axis) => {
    const from = pointOf(at);
    const rest = dot3(sub3(target, from), axis);
    return Math.abs(rest) < NOISE ? at : advance(at, add3(from, scale3(axis, rest))).at;
  }, first.at);
};

/**
 * A pull that would bring its point nearer by less than this, in statures, does nothing. Whole degrees are coarser, and under a
 * resting finger their errors would add up to a slow creep.
 */
export const LEAST_WAY = 0.0005;

/** Whether a pull brings its point nearer to the target by more than `by`. If not, the pose stays as it is. */
export const isNearer = (now: Vec3, before: Vec3, target: Vec3, by: number): boolean =>
  len3(sub3(target, now)) < len3(sub3(target, before)) - by;
