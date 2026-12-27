import { radToDeg } from '../core/angles.js';
import { conjugateQuat, mulQuat, rotateVec3, type Quat } from '../core/quat.js';
import type { Skeleton } from '../core/types.js';
import type { Vec3 } from '../core/vec3.js';
import { issueOf } from './issue-message.js';
import type { Issue } from './issue.js';
import { ANGLE_EPSILON, overshootOf } from './rom-check.js';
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
 * of the rotation once every component off that axis is dropped. The twist is
 * positive to the figure's left, as in the rig.
 */
const swingTwist = (relative: Quat): { swing: number; twist: number } => {
  const [, y, , w] = relative;
  const along = Math.hypot(y, w); // the twist quaternion's magnitude, before normalising
  if (along < 1e-9) return { swing: 180, twist: 0 };

  const twist = Math.abs(2 * radToDeg(Math.atan2(y, w)));
  const swing = 2 * radToDeg(Math.acos(Math.min(1, along)));
  return {
    swing: Math.min(swing, 360 - swing),
    twist: Math.min(twist, 360 - twist) * (y * w < 0 ? -1 : 1),
  };
};

const NECK = { bone: 'neck', side: 'center' } as const;

const rotationIssues = (turn: number): Issue[] => {
  const overshoot = overshootOf(turn, wholeNeck('twist'));
  return overshoot === null ? [] : [issueOf({ code: 'cervical-rotation', ...NECK, channel: 'twist', ...overshoot })];
};

/** Leaning this much more to the side than to the front, as parts of 1, is no more than the dust of calculating. */
const AS_MUCH = 1e-9;

/** Which way the head leans off the chest: a nod or a side bend, with the sign of that channel. Halfway between the two it is a nod. */
const bendOf = (relative: Quat, swing: number): { channel: Channel; measured: number } => {
  const [left, , front] = rotateVec3(relative, UP);
  if (Math.abs(left) - Math.abs(front) > AS_MUCH) return { channel: 'abduct', measured: left > 0 ? swing : -swing };
  return { channel: 'flex', measured: front > 0 ? swing : -swing };
};

/**
 * How far a neck bends at all, whichever way. Other joints are far outside ten degrees beyond their range. A neck gets
 * more room, because in a shoulderstand the weight of the body presses it to about a right angle. Beyond this no neck goes.
 */
const MOST_BEND = 100;

const bendIssues = (relative: Quat, swing: number): Issue[] => {
  const { channel, measured } = bendOf(relative, swing);
  const overshoot = overshootOf(measured, wholeNeck(channel));
  if (overshoot === null) return [];
  const severity = swing <= MOST_BEND + ANGLE_EPSILON ? 'warning' : 'error';
  return [issueOf({ code: 'cervical-bend', ...NECK, channel, ...overshoot, severity })];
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
  return [...rotationIssues(twist), ...bendIssues(relative, swing)];
};
