import { rangeAt, type Channel } from '../anatomy/rom.js';
import { tidyDeg } from '../core/angles.js';
import type { BoneId } from '../core/types.js';
import { isAtPole, POLE_ELEVATION, type PoseSpecInput } from '../format/index.js';
import { aimBone, boneModeOf, figureOf, readDirection, setJoint, type AimChannel } from './bone.js';
import { readJoint } from './joints.js';

const clamp = (value: number, min: number, max: number): number => Math.min(max, Math.max(min, value));

const isJointChannel = (channel: Channel | AimChannel): channel is Channel =>
  channel !== 'azimuth' && channel !== 'elevation';

const isAimChannel = (channel: Channel | AimChannel): channel is AimChannel =>
  channel !== 'flex' && channel !== 'abduct';

const adjustAngle = (pose: PoseSpecInput, bone: BoneId, channel: Channel, delta: number): PoseSpecInput => {
  const joint = readJoint(figureOf(pose).joints?.[bone]);
  const range = rangeAt(bone, channel, joint.flex);
  if (range === undefined) throw new Error(`"${bone}" has no "${channel}": its joint cannot do that.`);
  const current = joint[channel];
  // An author may have gone beyond the range on purpose: a step leads back from there, never further out.
  const next = clamp(current + delta, Math.min(range.min, current), Math.max(range.max, current));
  return next === current ? pose : setJoint(pose, bone, channel, next);
};

const adjustDirection = (pose: PoseSpecInput, bone: BoneId, channel: AimChannel, delta: number): PoseSpecInput => {
  const direction = readDirection(figureOf(pose).aim?.[bone]);
  if (channel === 'azimuth' && isAtPole(direction.elevation)) return pose;
  const current = direction[channel] ?? 0;
  const next =
    channel === 'elevation' ? clamp(current + delta, -POLE_ELEVATION, POLE_ELEVATION) : tidyDeg(current + delta);
  return next === current ? pose : aimBone(pose, bone, { [channel]: next });
};

/**
 * One step of `delta` degrees on one channel of a bone, limited. A step that changes
 * nothing returns the same pose.
 *
 * A bone given by joint angles has `flex`, `abduct` and `twist`, as far as its joint can
 * do them, and stops at the end of the range in `anatomy/rom.ts`, for the turn of a knee with the bend it has.
 *
 * A bone given by a direction has:
 *  - `azimuth`: turns the bone about the upright of the root, positive toward the figure's left. It
 *    has no end and wraps around at 180. Straight up or down there is no azimuth, so
 *    there a step does nothing.
 *  - `elevation`: raises or lowers the bone and stops at straight up (90) and straight
 *    down (-90). Arriving there sets the azimuth to 0; a step back leads toward azimuth 0.
 *  - `twist`: turns the bone about its own length. It has no end and wraps around at 180.
 * The joint's range does not limit a direction: the range is measured against the parent
 * bone, a direction against the root. `validatePose` checks the posture that comes out.
 *
 * Asking for a channel the bone does not have is a mistake of the caller, and throws.
 */
export const adjustJoint = (
  pose: PoseSpecInput,
  bone: BoneId,
  channel: Channel | AimChannel,
  delta: number,
): PoseSpecInput => {
  const mode = boneModeOf(pose, bone);
  if (mode === 'joint' && isJointChannel(channel)) return adjustAngle(pose, bone, channel, delta);
  if (mode === 'aim' && isAimChannel(channel)) return adjustDirection(pose, bone, channel, delta);
  const given = mode === 'joint' ? 'joint angles' : 'a direction';
  throw new Error(`"${bone}" is given by ${given} and has no "${channel}".`);
};
