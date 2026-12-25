import { nearestJointAngles } from '../anatomy/decompose.js';
import { aimedTwistAxis, aimRotation } from '../core/aim.js';
import { radToDeg, tidyDeg } from '../core/angles.js';
import { angleAbout, conjugateQuat, mulQuat, rotateVec3, yawPitchRollDeg, type Quat } from '../core/quat.js';
import { DEFAULT_RIG } from '../core/rig.js';
import { solveSkeleton } from '../core/skeleton.js';
import type { BoneDef, BoneId, JointRotation, AimDirection } from '../core/types.js';
import type { Vec3 } from '../core/vec3.js';
import { completeFigure, isAtPole, resolveFigure } from '../format/index.js';
import type { FigureInput } from './joints.js';

const without = <T extends object>(record: T, key: BoneId): T =>
  Object.fromEntries(Object.entries(record).filter(([id]) => id !== key)) as T;

/** The figure with this bone at rest: neither turned by its joint nor aimed. */
export const releaseBone = (figure: FigureInput, bone: BoneId): FigureInput => ({
  ...figure,
  ...(figure.joints === undefined ? {} : { joints: without(figure.joints, bone) }),
  ...(figure.aim === undefined ? {} : { aim: without(figure.aim, bone) }),
});

/** A direction the format accepts: straight up or down there is no azimuth, so it is 0 there. */
export const legalDirection = ({ azimuth, elevation, twist = 0 }: AimDirection): AimDirection => ({
  azimuth: isAtPole(elevation) ? 0 : azimuth,
  elevation,
  ...(twist === 0 ? {} : { twist }),
});

const definitionOf = (bone: BoneId): BoneDef => DEFAULT_RIG.bones.find((def) => def.id === bone) as BoneDef;

/** How the bone is turned in the room. */
const orientationIn = (figure: FigureInput, bone: BoneId): Quat =>
  solveSkeleton(resolveFigure(completeFigure(figure)), DEFAULT_RIG).bones[bone].orientation;

/** From the room into the root of the figure, which is what a direction of `aim` counts from. */
const intoRoot = ({ root = {} }: FigureInput): Quat =>
  conjugateQuat(yawPitchRollDeg(root.yaw ?? 0, root.pitch ?? 0, root.roll ?? 0));

/** A way through the room as the figure has it in `aim`: a finger pulls in the room, a bone is aimed from the root. */
export const roomToFigure = (figure: FigureInput, way: Vec3): Vec3 => rotateVec3(intoRoot(figure), way);

/**
 * The direction that keeps the bone where it is, twist included, so that
 * everything hanging off it stays in place too.
 */
export const solvedDirection = (figure: FigureInput, bone: BoneId): AimDirection => {
  const def = definitionOf(bone);
  const turn = mulQuat(intoRoot(figure), orientationIn(figure, bone));
  const [x, y, z] = rotateVec3(turn, def.dir);
  const aim = legalDirection({
    azimuth: tidyDeg(radToDeg(Math.atan2(x, z))),
    elevation: tidyDeg(radToDeg(Math.atan2(y, Math.hypot(x, z)))),
  });
  const rest = mulQuat(conjugateQuat(aimRotation(def, aim)), turn);
  return legalDirection({ ...aim, twist: tidyDeg(angleAbout(aimedTwistAxis(def), rest)) });
};

/** The joint angles that keep the bone where it is. */
export const solvedJoint = (figure: FigureInput, bone: BoneId): JointRotation => {
  // A bone at rest is turned exactly as its parent is.
  const parent = orientationIn(releaseBone(figure, bone), bone);
  return nearestJointAngles(definitionOf(bone), mulQuat(conjugateQuat(parent), orientationIn(figure, bone)));
};
