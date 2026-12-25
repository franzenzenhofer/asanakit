import { radToDeg, tidyDeg } from '../core/angles.js';
import { jointQuat } from '../core/joints.js';
import { angleAbout, conjugateQuat, mulQuat, rotateVec3, type Quat } from '../core/quat.js';
import type { BoneDef, JointRotation } from '../core/types.js';
import { cross3, dot3, len3, scale3, sub3, type Vec3 } from '../core/vec3.js';
import { ROM, type Channel } from './rom.js';

/** Closer to the flexion axis than this, a direction no longer says how far the joint is flexed. */
const ON_AXIS = 1e-7;

const CHANNELS: readonly Channel[] = ['flex', 'abduct', 'twist'];

/** The part of `v` at right angles to the unit vector `axis`. */
const across = (axis: Vec3, v: Vec3): Vec3 => sub3(v, scale3(axis, dot3(axis, v)));

/**
 * The two abductions that bring the bone as far along the flexion axis as `aim` is.
 * Flexion turns about that axis and cannot change this part, so abduction has to. Where
 * even 90 degrees is too little (a foot aimed sideways), 90 is the nearest.
 */
const abductionsFor = ({ dir, flexAxis, abductAxis }: BoneDef, aim: Vec3): readonly [number, number] => {
  const sideways = dot3(flexAxis, aim) * Math.sign(dot3(flexAxis, cross3(abductAxis, dir)));
  const along = dot3(dir, abductAxis);
  const rest = Math.sqrt(Math.max(0, len3(across(flexAxis, aim)) ** 2 - along ** 2));
  return [radToDeg(Math.atan2(sideways, rest)), radToDeg(Math.atan2(sideways, -rest))];
};

/** The flexion that brings the abducted bone onto `aim`, or null when it lies on the flexion axis. */
const flexionFor = (bone: BoneDef, abduct: number, aim: Vec3): number | null => {
  const from = across(bone.flexAxis, rotateVec3(jointQuat(bone, { abduct }), bone.dir));
  const to = across(bone.flexAxis, aim);
  if (len3(from) < ON_AXIS || len3(to) < ON_AXIS) return null;
  return radToDeg(Math.atan2(dot3(bone.flexAxis, cross3(from, to)), dot3(from, to)));
};

const withTwist = (bone: BoneDef, turn: Quat, swing: { flex: number; abduct: number }): JointRotation => {
  const rest = mulQuat(conjugateQuat(jointQuat(bone, swing)), turn);
  return { flex: tidyDeg(swing.flex), abduct: tidyDeg(swing.abduct), twist: tidyDeg(angleAbout(bone.twistAxis, rest)) };
};

/** On the flexion axis, flexion and twist are the same movement: all of it as twist, or all as flexion. */
const onFlexionAxis = (bone: BoneDef, turn: Quat, abduct: number): readonly JointRotation[] => {
  const twisted = withTwist(bone, turn, { flex: 0, abduct });
  return [twisted, ...[twisted.twist, -twisted.twist].map((flex) => withTwist(bone, turn, { flex, abduct }))];
};

/** Degrees beyond what the joint can do, over all channels. A channel the joint lacks allows none. */
const beyondRange = (bone: BoneDef, joint: JointRotation): number =>
  CHANNELS.reduce((sum, channel) => {
    const { min, max } = ROM[bone.id][channel] ?? { min: 0, max: 0 };
    return sum + Math.max(0, min - joint[channel], joint[channel] - max);
  }, 0);

const effort = (joint: JointRotation): number =>
  CHANNELS.reduce((sum, channel) => sum + Math.abs(joint[channel]), 0);

/**
 * The joint angles that turn the bone by `turn` against its parent. Every turn has two
 * spellings (an arm overhead is 180 of flexion, or 180 of abduction and 180 of twist);
 * this picks the one a real joint can do, then the one that moves the least.
 */
export const nearestJointAngles = (bone: BoneDef, turn: Quat): JointRotation => {
  const aim = rotateVec3(turn, bone.dir);
  const spellings = abductionsFor(bone, aim).flatMap((abduct) => {
    const flex = flexionFor(bone, abduct, aim);
    return flex === null ? onFlexionAxis(bone, turn, abduct) : [withTwist(bone, turn, { flex, abduct })];
  });
  return spellings.reduce((best, next) => {
    const gain = beyondRange(bone, best) - beyondRange(bone, next) || effort(best) - effort(next);
    return gain > 0 ? next : best;
  });
};
