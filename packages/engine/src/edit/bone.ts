import type { Channel } from '../anatomy/rom.js';
import type { BoneId, WorldDirection } from '../core/types.js';
import { extensionsOf, type PoseSpecInput } from '../format/index.js';
import { readJoint, writeJoint, type FigureInput, type JointValueInput } from './joints.js';
import { legalDirection, releaseBone, solvedDirection, solvedJoint } from './solved.js';

export type WorldChannel = 'azimuth' | 'elevation' | 'twist';

/** How the document says where a bone points: by the angles of its joint, or by a direction in the world. */
export type BoneMode = 'joint' | 'world';

type DirectionInput = NonNullable<FigureInput['world']>[BoneId];

export const figureOf = (pose: PoseSpecInput): FigureInput => pose.figure ?? {};

export const boneModeOf = (pose: PoseSpecInput, bone: BoneId): BoneMode =>
  figureOf(pose).world?.[bone] === undefined ? 'joint' : 'world';

/** The format fills in 0 for whatever a direction leaves out. */
export const readDirection = (value: DirectionInput): WorldDirection => ({
  azimuth: value?.azimuth ?? 0,
  elevation: value?.elevation ?? 0,
  twist: value?.twist,
});

/** What other programs keep with this bone. It stays with the bone, whichever way the bone is given. */
const extensionsAt = ({ joints, world }: FigureInput, bone: BoneId): ReturnType<typeof extensionsOf> =>
  extensionsOf(joints?.[bone] ?? world?.[bone]);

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

const withDirection = (pose: PoseSpecInput, bone: BoneId, direction: WorldDirection): PoseSpecInput => {
  const value = { ...legalDirection(direction), ...extensionsAt(figureOf(pose), bone) };
  const figure = releaseBone(figureOf(pose), bone);
  return { ...pose, figure: { ...figure, world: { ...figure.world, [bone]: value } } };
};

/** Set one joint angle in degrees. A bone given by direction becomes one given by joint angles. */
export const setJoint = (pose: PoseSpecInput, bone: BoneId, channel: Channel, value: number): PoseSpecInput =>
  withJoint(pose, bone, writeJoint({ ...readJoint(figureOf(pose).joints?.[bone]), [channel]: value }));

/**
 * Point a bone somewhere in the world. What `change` leaves out stays as it is, for a
 * bone given by joint angles as it is solved. Azimuth and elevation of one movement
 * belong in one call: a bone at the pole has no azimuth to set on its own.
 */
export const aimBone = (pose: PoseSpecInput, bone: BoneId, change: Partial<WorldDirection>): PoseSpecInput => {
  const figure = figureOf(pose);
  const authored = figure.world?.[bone];
  const current = authored === undefined ? solvedDirection(figure, bone) : readDirection(authored);
  return withDirection(pose, bone, { ...current, ...change });
};

/** Say the same posture the other way: the bone, its twist and everything hanging off it stay in place. */
export const setBoneMode = (pose: PoseSpecInput, bone: BoneId, mode: BoneMode): PoseSpecInput => {
  if (boneModeOf(pose, bone) === mode) return pose;
  return mode === 'world'
    ? withDirection(pose, bone, solvedDirection(figureOf(pose), bone))
    : withJoint(pose, bone, writeJoint(solvedJoint(figureOf(pose), bone)));
};

/** Back to rest: in line with its parent, as in standing. */
export const resetBone = (pose: PoseSpecInput, bone: BoneId): PoseSpecInput =>
  withJoint(pose, bone, undefined);
