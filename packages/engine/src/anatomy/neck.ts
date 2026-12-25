import { radToDeg } from '../core/angles.js';
import { conjugateQuat, mulQuat, rotateVec3, type Quat } from '../core/quat.js';
import type { Skeleton } from '../core/types.js';
import type { Vec3 } from '../core/vec3.js';
import type { Issue } from './issue.js';
import { degrees, severityOf } from './rom-check.js';
import { ROM, type Channel } from './rom.js';

/** Every bone's rest frame: +y along the bone, +z out through the front of the body. */
const UP: Vec3 = [0, 1, 0];

/** What the whole neck can do is what its two bones can do together. */
const wholeNeck = (channel: Channel): { min: number; max: number } => {
  const [neck, head] = [ROM.neck[channel], ROM.head[channel]];
  if (neck === undefined || head === undefined) throw new Error(`The neck has no range for "${channel}"`);
  return { min: neck.min + head.min, max: neck.max + head.max };
};

/**
 * Split a rotation into the part that spins about the bone's own long axis
 * (+y in every bone's rest frame) and the part that swings the axis itself -
 * the classic swing-twist decomposition. The twist quaternion is what is left
 * of the rotation once every component off that axis is dropped.
 */
const swingTwist = (relative: Quat): { swing: number; twist: number } => {
  const [, y, , w] = relative;
  const along = Math.hypot(y, w); // the twist quaternion's magnitude, before normalising
  if (along < 1e-9) return { swing: 180, twist: 0 };

  const twist = Math.abs(2 * radToDeg(Math.atan2(y, w)));
  const swing = 2 * radToDeg(Math.acos(Math.min(1, along)));
  return {
    swing: Math.min(swing, 360 - swing),
    twist: Math.min(twist, 360 - twist),
  };
};

interface Bend {
  readonly way: string;
  readonly limit: number;
  readonly advice: string;
}

const FORWARD_ADVICE =
  'Let the upper back share the curve, or lift the head. In a shoulderstand or plough, raise the shoulders on folded blankets or let the trunk slant.';

/**
 * Which way the head leans off the chest. The advice depends on it: a fish pose is extending
 * and wants its ribcage to take the arch; a plough is flexing and wants the opposite.
 */
const bendOf = (relative: Quat): Bend => {
  const [left, , front] = rotateVec3(relative, UP);
  const [flex, lateral] = [wholeNeck('flex'), wholeNeck('abduct')];
  if (Math.abs(left) > Math.abs(front)) return { way: 'sideways', limit: lateral.max, advice: 'Let the upper back lean with it.' };
  return front > 0
    ? { way: 'forward', limit: flex.max, advice: FORWARD_ADVICE }
    : { way: 'back', limit: -flex.min, advice: 'Arch the upper back and let the ribcage carry the curve, not the neck.' };
};

const rotationIssues = (turn: number): Issue[] => {
  const range = wholeNeck('twist');
  const severity = severityOf(turn, range);
  if (severity === null) return [];
  const verdict = severity === 'error' ? 'far outside' : 'outside';
  const message = `The head is turned ${degrees(turn)} from the chest, ${verdict} the ${degrees(range.max)} a trained neck reaches. Turn the upper back with it, or turn the head less.`;
  return [{ code: 'cervical-rotation', severity, message }];
};

/**
 * A warning, however far. In a shoulderstand the weight of the body presses the neck to about a
 * right angle, so up to 100 that is the honest answer. Beyond about 100 no neck goes, and that
 * becomes an error once the two bundled poses that do it, karnapidasana and matsyasana, are
 * corrected (E6-12 in docs/roadmap).
 */
const bendIssues = (swing: number, { way, limit, advice }: Bend): Issue[] => {
  if (severityOf(swing, { min: -limit, max: limit }) === null) return [];
  const message = `The head is bent ${degrees(swing)} ${way} on the chest, outside the ${degrees(limit)} a trained neck reaches. ${advice}`;
  return [{ code: 'cervical-bend', severity: 'warning', message }];
};

/**
 * The neck, measured the only way that means anything: the whole cervical spine
 * at once, head against CHEST. Either bone alone can look innocent while the
 * pair of them turns the skull further than a skull turns.
 *
 * A neck does two separable things and they have separate limits, so they are
 * separated here: the TWIST about the head's own long axis, which is axial
 * rotation - looking over your shoulder - and the SWING left over, which is
 * every nod and side-bend together. Taking the plain angle between the two
 * facing directions instead would call a head tipped back over a lifted chest
 * "180 degrees of rotation", and a fish pose is not a broken neck.
 */
export const cervicalIssues = (skeleton: Skeleton): Issue[] => {
  // The CHEST is the thorax, not the lumbar spine below it.
  const relative = mulQuat(conjugateQuat(skeleton.bones.thorax.orientation), skeleton.bones.head.orientation);
  const { swing, twist } = swingTwist(relative);
  return [...rotationIssues(twist), ...bendIssues(swing, bendOf(relative))];
};
