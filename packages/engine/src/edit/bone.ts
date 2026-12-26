import type { Channel } from '../anatomy/rom.js';
import type { BoneId, AimDirection } from '../core/types.js';
import { extensionsOf, type PoseSpecInput } from '../format/index.js';
import { readJoint, writeJoint, type FigureInput, type JointValueInput } from './joints.js';
import { legalDirection, releaseBone, solvedDirection, solvedJoint } from './solved.js';

export type AimChannel = 'azimuth' | 'elevation' | 'twist';

/** How the document says where a bone points: by the angles of its joint, or by a direction seen from the root. */
export type BoneMode = 'joint' | 'aim';

type DirectionInput = NonNullable<FigureInput['aim']>[BoneId];

export const figureOf = (pose: PoseSpecInput): FigureInput => pose.figure ?? {};

export const boneModeOf = (pose: PoseSpecInput, bone: BoneId): BoneMode =>
  figureOf(pose).aim?.[bone] === undefined ? 'joint' : 'aim';

/** The format fills in 0 for whatever a direction leaves out. */
export const readDirection = (value: DirectionInput): AimDirection => ({
  azimuth: value?.azimuth ?? 0,
  elevation: value?.elevation ?? 0,
  twist: value?.twist,
});

/** What other programs keep with this bone. It stays with the bone, whichever way the bone is given. */
const extensionsAt = ({ joints, aim }: FigureInput, bone: BoneId): ReturnType<typeof extensionsOf> =>
  extensionsOf(joints?.[bone] ?? aim?.[bone]);

/** A number has no room for more keys, so with any of them the joint is written as a map. */
const jointWith = (value: JointValueInput, extensions: ReturnType<typeof extensionsOf>): JointValueInput => {
  if (Object.keys(extensions).length === 0) return value;
  return { ...(typeof value === 'number' ? { flex: value } : value), ...extensions };
};

/** One bone is given one way only, so writing it as a joint takes its direction away, and the reverse. */
const withJoint = (pose: PoseSpecInput, bone: BoneId, angles: JointValueInput): PoseSpecInput => {
  const value = jointWith(angles, extensionsAt(figureOf(pose), bone));
  const figure = releaseBone(figureOf(pose), bone);
  return value === undefined
    ? { ...pose, figure }
    : { ...pose, figure: { ...figure, joints: { ...figure.joints, [bone]: value } } };
};

const withDirection = (pose: PoseSpecInput, bone: BoneId, direction: AimDirection): PoseSpecInput => {
  const value = { ...legalDirection(direction), ...extensionsAt(figureOf(pose), bone) };
  const figure = releaseBone(figureOf(pose), bone);
  return { ...pose, figure: { ...figure, aim: { ...figure.aim, [bone]: value } } };
};

/** Set one joint angle in degrees. A bone given by direction becomes one given by joint angles. */
export const setJoint = (pose: PoseSpecInput, bone: BoneId, channel: Channel, value: number): PoseSpecInput =>
  withJoint(pose, bone, writeJoint({ ...readJoint(figureOf(pose).joints?.[bone]), [channel]: value }));

/**
 * Point a bone somewhere, seen from the root of the figure. What `change` leaves out stays as it is, for a
 * bone given by joint angles as it is solved. Azimuth and elevation of one movement
 * belong in one call: a bone at the pole has no azimuth to set on its own.
 */
export const aimBone = (pose: PoseSpecInput, bone: BoneId, change: Partial<AimDirection>): PoseSpecInput => {
  const figure = figureOf(pose);
  const authored = figure.aim?.[bone];
  const current = authored === undefined ? solvedDirection(figure, bone) : readDirection(authored);
  return withDirection(pose, bone, { ...current, ...change });
};

/** Say the same posture the other way: the bone, its twist and everything hanging off it stay in place. */
export const setBoneMode = (pose: PoseSpecInput, bone: BoneId, mode: BoneMode): PoseSpecInput => {
  if (boneModeOf(pose, bone) === mode) return pose;
  return mode === 'aim'
    ? withDirection(pose, bone, solvedDirection(figureOf(pose), bone))
    : withJoint(pose, bone, writeJoint(solvedJoint(figureOf(pose), bone)));
};

/** Back to rest: in line with its parent, as in standing. */
export const resetBone = (pose: PoseSpecInput, bone: BoneId): PoseSpecInput =>
  withJoint(pose, bone, undefined);

/** One bone turned as another figure has it, said the way that figure says it. What other programs keep with the bone stays. */
export const withBoneOf = (pose: PoseSpecInput, bone: BoneId, { joints, aim }: FigureInput): PoseSpecInput => {
  if (aim?.[bone] !== undefined) return withDirection(pose, bone, readDirection(aim[bone]));
  const value = joints?.[bone];
  return withJoint(pose, bone, value === undefined ? undefined : writeJoint(readJoint(value)));
};
