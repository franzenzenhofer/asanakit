/** The two sides of a muscle of the trunk: they meet along the middle of the body, and a little paper stays between them there. */
import type { MuscleDef } from '../../anatomy/muscles.js';
import { len3 } from '../../core/vec3.js';
import { isOverTheMiddle, type Rung, type Strip } from './muscle-strips.js';

/** In gaps: how far each side keeps from the middle. A little more than half, so that neither side reaches into the gap round the other. */
const FROM_MIDDLE = 0.55;

/**
 * In statures: how far each side of a muscle keeps from the middle of the body. Null for one that lies over the middle or on a limb,
 * and for one over the hip: the rings of the seat go round the hip, and the two sides of it hardly meet.
 */
export const apartOf = (muscle: MuscleDef, on: Strip['on'], gap: number): number | null =>
  on === 'torso' && !isOverTheMiddle(muscle) && !muscle.isOverHip ? FROM_MIDDLE * gap : null;

/** What of a rung lies on its own side of the body. `apart` is in the measure of the ring. */
export const onItsSide = (rung: Rung, apart: number | null): Rung => {
  if (apart === null) return rung;
  const nearest = Math.asin(Math.min(apart / len3(rung.ring.left), 1));
  const outward = rung.middle < 0 ? -1 : 1;
  const within = (angle: number): number => Math.min(Math.max(angle, nearest), Math.PI - nearest);
  const [from, to] = [within(outward * rung.middle - rung.half), within(outward * rung.middle + rung.half)];
  return { ...rung, middle: (outward * (from + to)) / 2, half: (to - from) / 2 };
};
