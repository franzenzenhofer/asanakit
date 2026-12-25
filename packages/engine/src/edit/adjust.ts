import { ROM, type Channel } from '../anatomy/rom.js';
import { tidyDeg } from '../core/angles.js';
import type { BoneId } from '../core/types.js';
import { POLE_ELEVATION, type PoseSpecInput } from '../format/index.js';
import { aimBone, boneModeOf, figureOf, readDirection, setJoint, type WorldChannel } from './bone.js';
import { readJoint } from './joints.js';

const clamp = (value: number, min: number, max: number): number => Math.min(max, Math.max(min, value));

const isJointChannel = (channel: Channel | WorldChannel): channel is Channel =>
  channel !== 'azimuth' && channel !== 'elevation';

const isWorldChannel = (channel: Channel | WorldChannel): channel is WorldChannel =>
  channel !== 'flex' && channel !== 'abduct';

const adjustAngle = (pose: PoseSpecInput, bone: BoneId, channel: Channel, delta: number): PoseSpecInput => {
  const range = ROM[bone][channel];
  if (range === undefined) throw new Error(`"${bone}" has no "${channel}": its joint cannot do that.`);
  const current = readJoint(figureOf(pose).joints?.[bone])[channel];
  // An author may have gone beyond the range on purpose: a step leads back from there, never further out.
  const next = clamp(current + delta, Math.min(range.min, current), Math.max(range.max, current));
  return next === current ? pose : setJoint(pose, bone, channel, next);
};

const adjustDirection = (pose: PoseSpecInput, bone: BoneId, channel: WorldChannel, delta: number): PoseSpecInput => {
  const direction = readDirection(figureOf(pose).world?.[bone]);
  if (channel === 'azimuth' && Math.abs(direction.elevation) >= POLE_ELEVATION) return pose;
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
 * do them, and stops at the end of the range in `anatomy/rom.ts`.
 *
 * A bone given by a direction has:
 *  - `azimuth`: turns the bone about the vertical, positive toward the figure's left. It
 *    has no end and wraps around at 180. Straight up or down there is no azimuth, so
 *    there a step does nothing.
 *  - `elevation`: raises or lowers the bone and stops at straight up (90) and straight
 *    down (-90). Arriving there sets the azimuth to 0; a step back leads toward azimuth 0.
 *  - `twist`: turns the bone about its own length. It has no end and wraps around at 180.
 * The joint's range does not limit a direction: the range is measured against the parent
 * bone, a direction against the world. `validatePose` checks the posture that comes out.
 *
 * Asking for a channel the bone does not have is a mistake of the caller, and throws.
 */
export const adjustJoint = (
  pose: PoseSpecInput,
  bone: BoneId,
  channel: Channel | WorldChannel,
  delta: number,
): PoseSpecInput => {
  const mode = boneModeOf(pose, bone);
  if (mode === 'joint' && isJointChannel(channel)) return adjustAngle(pose, bone, channel, delta);
  if (mode === 'world' && isWorldChannel(channel)) return adjustDirection(pose, bone, channel, delta);
  const given = mode === 'joint' ? 'joint angles' : 'a world direction';
  throw new Error(`"${bone}" is given by ${given} and has no "${channel}".`);
};
