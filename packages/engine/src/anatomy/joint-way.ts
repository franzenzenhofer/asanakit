/**
 * How a joint gets from one position to another, seen from the bone it hangs on.
 *
 * A joint turns evenly about one axis: the shortest way between two rotations. Two joints need more than that.
 *
 * An arm that hangs down and one that is overhead are about half a turn apart, so the shorter way round can lead back
 * through the trunk. Where the shorter way leaves the range of the joint and the longer one leaves it less, the joint takes
 * the longer one.
 *
 * A knee and an elbow bend and roll, and nothing else. The one axis of a bend together with a roll would tip the shin
 * sideways on the way, so there each movement turns about its own axis.
 */
import { jointQuat } from '../core/joints.js';
import { slerpQuat, slerpQuatLongWay, type Quat } from '../core/quat.js';
import type { BoneDef, JointRotation } from '../core/types.js';
import { beyondRange, measuredJointAngles } from './decompose.js';
import { isHinge } from './rom.js';

/** The rotation of a joint after a share of the way, from 0 to 1. */
export type JointWay = (share: number) => Quat;

/** Where a way is compared with the range of the joint. */
const LOOKED_AT = [0.25, 0.5, 0.75];

/** The longer way has to save more than this many degrees, or two ways that are equally good would be chosen by rounding. */
const WORTH_IT = 1;

const beyondOnWay = (bone: BoneDef, way: JointWay): number =>
  LOOKED_AT.reduce((sum, share) => sum + beyondRange(bone, measuredJointAngles(bone, way(share))), 0);

const hingeWay = (bone: BoneDef, from: Quat, to: Quat): JointWay => {
  const [a, b] = [measuredJointAngles(bone, from), measuredJointAngles(bone, to)];
  return (share) => {
    const between = (channel: keyof JointRotation): number => a[channel] + (b[channel] - a[channel]) * share;
    return jointQuat(bone, { flex: between('flex'), abduct: between('abduct'), twist: between('twist') });
  };
};

/** The way of the joint that moves this bone, between two rotations against the bone it hangs on. */
export const jointWay = (bone: BoneDef, from: Quat, to: Quat): JointWay => {
  if (isHinge(bone.id)) return hingeWay(bone, from, to);
  const shorter: JointWay = (share) => slerpQuat(from, to, share);
  const longer: JointWay = (share) => slerpQuatLongWay(from, to, share);
  return beyondOnWay(bone, shorter) - beyondOnWay(bone, longer) > WORTH_IT ? longer : shorter;
};
