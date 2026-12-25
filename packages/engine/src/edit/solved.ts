import { nearestJointAngles } from '../anatomy/decompose.js';
import { radToDeg, tidyDeg } from '../core/angles.js';
import { angleAbout, conjugateQuat, mulQuat, rotateVec3, type Quat } from '../core/quat.js';
import { DEFAULT_RIG } from '../core/rig.js';
import { solveSkeleton, worldOrientation } from '../core/skeleton.js';
import type { BoneDef, BoneId, JointRotation, WorldDirection } from '../core/types.js';
import { figureSchema, POLE_ELEVATION, resolveFigure } from '../format/index.js';
import type { FigureInput } from './joints.js';

const without = <T extends object>(record: T, key: BoneId): T =>
  Object.fromEntries(Object.entries(record).filter(([id]) => id !== key)) as T;

/** The figure with this bone at rest: neither turned by its joint nor aimed. */
export const releaseBone = (figure: FigureInput, bone: BoneId): FigureInput => ({
  ...figure,
  ...(figure.joints === undefined ? {} : { joints: without(figure.joints, bone) }),
  ...(figure.world === undefined ? {} : { world: without(figure.world, bone) }),
});

/** A direction the format accepts: straight up or down there is no azimuth, so it is 0 there. */
export const legalDirection = ({ azimuth, elevation, twist = 0 }: WorldDirection): WorldDirection => ({
  azimuth: Math.abs(elevation) >= POLE_ELEVATION ? 0 : azimuth,
  elevation,
  ...(twist === 0 ? {} : { twist }),
});

const definitionOf = (bone: BoneId): BoneDef => DEFAULT_RIG.bones.find((def) => def.id === bone) as BoneDef;

/**
 * How the bone is turned in the world. Solved without `mirror`: a document names the
 * bones of the figure as authored, and mirroring comes after everything written in it.
 */
const orientationIn = (figure: FigureInput, bone: BoneId): Quat =>
  solveSkeleton(resolveFigure({ ...figureSchema.parse(figure), mirror: false }), DEFAULT_RIG).bones[bone].orientation;

/**
 * The world direction that keeps the bone where it is, twist included, so that
 * everything hanging off it stays in place too.
 */
export const solvedDirection = (figure: FigureInput, bone: BoneId): WorldDirection => {
  const def = definitionOf(bone);
  const orientation = orientationIn(figure, bone);
  const [x, y, z] = rotateVec3(orientation, def.dir);
  const aim = legalDirection({
    azimuth: tidyDeg(radToDeg(Math.atan2(x, z))),
    elevation: tidyDeg(radToDeg(Math.atan2(y, Math.hypot(x, z)))),
  });
  const rest = mulQuat(orientation, conjugateQuat(worldOrientation(def, aim)));
  return legalDirection({ ...aim, twist: tidyDeg(angleAbout([x, y, z], rest)) });
};

/**
 * The joint angles that keep the bone where it is. Only a foot cannot always do that:
 * aimed straight sideways from its shin it is out of reach of its two joint axes, and
 * then it gets the nearest direction they do reach.
 */
export const solvedJoint = (figure: FigureInput, bone: BoneId): JointRotation => {
  // A bone at rest is turned exactly as its parent is.
  const parent = orientationIn(releaseBone(figure, bone), bone);
  return nearestJointAngles(definitionOf(bone), mulQuat(conjugateQuat(parent), orientationIn(figure, bone)));
};
