/** One joint brought back into its range, before anybody asks what that does to the rest of the pose. */
import { measuredJointAngles } from '../anatomy/decompose.js';
import { limbRolls } from '../anatomy/limb-fit.js';
import { cervicalIssues } from '../anatomy/neck.js';
import { CHANNELS, ROM } from '../anatomy/rom.js';
import { jointQuat } from '../core/joints.js';
import { angleAbout, axisAngleDeg, conjugateQuat, mulQuat, QUAT_IDENTITY, slerpQuat, type Quat } from '../core/quat.js';
import { DEFAULT_RIG } from '../core/rig.js';
import type { BoneId, JointRotation, Skeleton } from '../core/types.js';
import type { Vec3 } from '../core/vec3.js';
import type { PoseSpecInput } from '../format/index.js';
import { boneModeOf, figureOf, setJoint } from './bone.js';
import { definitionOf, hangingOn, turnBetween, turnedInRoom, type Rest } from './carry.js';
import { readJoint } from './joints.js';
import { postureOf, type Posture } from './posture.js';

/** How a joint is limited. */
export interface Limiting {
  /** Degrees within the end of the range. Whole degrees do not always hit the end itself. */
  readonly margin: number;
  readonly rest: Rest;
}

/** Every angle that is out of its range brought into it. A movement the joint does not have is taken away. */
const withinRange = (bone: BoneId, joint: JointRotation, margin: number): JointRotation =>
  CHANNELS.reduce((limited, channel) => {
    const range = ROM[bone][channel];
    const angle = joint[channel];
    if (range === undefined) return { ...limited, [channel]: 0 };
    if (angle >= range.min && angle <= range.max) return limited;
    return { ...limited, [channel]: angle > range.max ? range.max - margin : range.min + margin };
  }, joint);

/** Written angles stay written angles, and those within their range keep their numbers. */
const limitedAngles = (posture: Posture, bone: BoneId, rest: Rest): PoseSpecInput => {
  const angles = readJoint(figureOf(posture.pose).joints?.[bone]);
  const within = withinRange(bone, angles, 0);
  const pose = CHANNELS.filter((channel) => within[channel] !== angles[channel])
    .reduce((edited, channel) => setJoint(edited, bone, channel, within[channel]), posture.pose);
  return turnedInRoom({ ...posture, pose }, hangingOn(bone, rest), turnBetween(posture, pose, bone));
};

/** How a bone is turned in the room as lint sees it: a roll that nobody wrote is the one a body has there. */
const orientationForLint = ({ skeleton, aim }: Posture): ((bone: BoneId) => Quat) => {
  const rolls = new Map(limbRolls(skeleton, aim, DEFAULT_RIG).flatMap((limb) => [...limb.rolls]));
  return (bone) => mulQuat(skeleton.bones[bone].orientation, axisAngleDeg(definitionOf(bone).dir, rolls.get(bone) ?? 0));
};

/** How to limit a joint. What takes long, measuring it, is done once for all the ways. */
export type Limiter = (limiting: Limiting) => PoseSpecInput;

/** A direction stays a direction. Its joint angles are measured, limited, and give the turn that the bone has to make. */
const directionLimiter = (posture: Posture, bone: BoneId): Limiter => {
  const def = definitionOf(bone);
  // Lint measures no joint at the pelvis, which hangs on nothing, so none can be at fault.
  if (def.parent === null) throw new Error(`"${bone}" is given by a direction and has no joint to limit`);
  const orientationOf = orientationForLint(posture);
  const [parent, orientation] = [orientationOf(def.parent), orientationOf(bone)];
  const joint = measuredJointAngles(def, mulQuat(conjugateQuat(parent), orientation));
  return ({ margin, rest }) => {
    const within = mulQuat(parent, jointQuat(def, withinRange(bone, joint, margin)));
    return turnedInRoom(posture, [bone, ...hangingOn(bone, rest)], mulQuat(within, conjugateQuat(orientation)));
  };
};

/** The length of neck and head at rest, about which the head turns. */
const UP: Vec3 = [0, 1, 0];

/** The head against the chest, with its bend and its turn each within what a neck can do. */
const neckWithinRange = (skeleton: Skeleton, relative: Quat, margin: number): Quat => {
  const twist = axisAngleDeg(UP, angleAbout(UP, relative));
  const parts = { swing: mulQuat(relative, conjugateQuat(twist)), twist };
  for (const issue of cervicalIssues(skeleton)) {
    if (issue.code === 'cervical-bend') {
      parts.swing = slerpQuat(QUAT_IDENTITY, parts.swing, (Math.abs(issue.limit) - margin) / Math.abs(issue.measured));
    }
    if (issue.code === 'cervical-rotation') parts.twist = axisAngleDeg(UP, issue.limit - Math.sign(issue.limit) * margin);
  }
  return mulQuat(parts.swing, parts.twist);
};

/** Neck and head turn as one, as they do under a finger. Lint measures them as one, too. */
const limitedNeck = (posture: Posture, margin: number): PoseSpecInput => {
  const { skeleton } = posture;
  const { thorax, head } = skeleton.bones;
  const relative = mulQuat(conjugateQuat(thorax.orientation), head.orientation);
  const within = mulQuat(thorax.orientation, neckWithinRange(skeleton, relative, margin));
  return turnedInRoom(posture, ['neck', 'head'], mulQuat(within, conjugateQuat(head.orientation)));
};

/** What brings one joint within its range. Whichever way the author gave the bone, by angles or by a direction, it stays. */
export const limiterOf = (posture: Posture, bone: BoneId): Limiter => {
  const isAngles = boneModeOf(posture.pose, bone) === 'joint';
  if (bone === 'neck') {
    return ({ margin, rest }): PoseSpecInput => limitedNeck(isAngles ? postureOf(limitedAngles(posture, bone, rest)) : posture, margin);
  }
  return isAngles ? ({ rest }): PoseSpecInput => limitedAngles(posture, bone, rest) : directionLimiter(posture, bone);
};
