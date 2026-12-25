import { mirrorId, sideOf, type BoneId } from '../core/types.js';
import { isExtension } from './extensions.js';
import { reflected } from './numbers.js';
import type { Expectation } from './expect.js';
import type { PoseSpecInput } from './schema.js';
import type { BodySide } from './vocabulary.js';

type Figure = NonNullable<PoseSpecInput['figure']>;
type Root = NonNullable<Figure['root']>;
type Joint = NonNullable<NonNullable<Figure['joints']>[BoneId]>;
type Direction = NonNullable<NonNullable<Figure['aim']>[BoneId]>;

const OTHER_SIDE: Readonly<Record<BodySide, BodySide>> = { left: 'right', right: 'left' };

/** The map with these numbers turned round, where it has them. */
const withReflected = <T extends object>(map: T, keys: readonly (keyof T)[]): T => {
  const turned = keys.flatMap((key) => {
    const value = map[key];
    return typeof value === 'number' ? [[key, reflected(value)]] : [];
  });
  return { ...map, ...Object.fromEntries(turned) as Partial<T> };
};

/** Every bone under the name of its counterpart. The keys of other programs keep their name and their value. */
const mirrorBones = <V>(map: Partial<Record<BoneId, V>>, mirrorValue: (value: V, bone: BoneId) => V): Partial<Record<BoneId, V>> =>
  Object.fromEntries((Object.entries(map) as [BoneId, V | undefined][]).map(([bone, value]) =>
    isExtension(bone) || value === undefined ? [bone, value] : [mirrorId(bone), mirrorValue(value, bone)]));

/**
 * A limb counts its angles from its own side of the body, so they are the same on the other side. The trunk has one set
 * of axes for both: it leans and turns to the left with a positive angle, and to the right with a negative one.
 */
const mirrorJoint = (joint: Joint, bone: BoneId): Joint =>
  typeof joint === 'number' || sideOf(bone) !== 'center'
    ? joint
    : withReflected(joint, ['abduct', 'adduct', 'twist', 'externalRotation', 'internalRotation']);

/** An azimuth counts from the middle of the body for every bone; a twist has the sign it has in a joint. */
const mirrorDirection = (direction: Direction, bone: BoneId): Direction =>
  withReflected(direction, sideOf(bone) === 'center' ? ['azimuth', 'twist'] : ['azimuth']);

const mirrorRoot = (root: Root): Root => {
  const turned = withReflected(root, ['yaw', 'roll']);
  if (root.position === undefined) return turned;
  const [x, y, z] = root.position;
  return { ...turned, position: [reflected(x), y, z] };
};

const mirrorFigure = (figure: Figure): Figure => ({
  ...figure,
  ...(figure.root === undefined ? {} : { root: mirrorRoot(figure.root) }),
  ...(figure.joints === undefined ? {} : { joints: mirrorBones<Joint>(figure.joints, mirrorJoint) }),
  ...(figure.aim === undefined ? {} : { aim: mirrorBones<Direction>(figure.aim, mirrorDirection) }),
});

/** The relations that name landmarks. */
const WITH_LANDMARKS = ['touch', 'apart', 'onFloor', 'offFloor', 'level', 'stacked', 'straight', 'bent'] as const;

/** What was true on one side is true of the same parts on the other. A twist turns the other way; up stays up. */
const mirrorClaim = (claim: Expectation): Expectation => {
  const swapped = WITH_LANDMARKS.flatMap((relation) => {
    const value = claim[relation];
    if (value === undefined) return [];
    return [[relation, typeof value === 'string' ? mirrorId(value) : value.map(mirrorId)]];
  });
  return { ...withReflected(claim, ['twist']), ...Object.fromEntries(swapped) as Partial<Expectation> };
};

/**
 * The other side of an asana, written out: a pose like any other, whose solved figure is the mirror image. It mirrors
 * `figure`, `shows` and `expect`; `contact`, the props and the annotations are still those of the side that was authored.
 */
export const mirrorPose = <Pose extends PoseSpecInput>(pose: Pose): Pose => ({
  ...pose,
  ...(pose.shows === undefined ? {} : { shows: OTHER_SIDE[pose.shows] }),
  ...(pose.expect === undefined ? {} : { expect: pose.expect.map(mirrorClaim) }),
  ...(pose.figure === undefined ? {} : { figure: mirrorFigure(pose.figure) }),
});
