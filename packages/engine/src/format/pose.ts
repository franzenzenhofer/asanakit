import { BONE_IDS, type BoneId, type KinematicPose } from '../core/types.js';
import type { FigureSpec } from './schema.js';

/** The bones of a map that also holds `x-` keys: the solver takes every key for a bone. */
const bonesOf = <V>(map: Partial<Record<BoneId, V>>): Partial<Record<BoneId, V>> =>
  Object.fromEntries(BONE_IDS.flatMap((bone) => (map[bone] === undefined ? [] : [[bone, map[bone]]])));

/** Turn the declarative figure block of a pose file into a solvable kinematic pose. */
export const resolveFigure = ({ root, joints, world, grounded }: FigureSpec): KinematicPose => ({
  root: { position: root.position, yaw: root.yaw, pitch: root.pitch, roll: root.roll, scale: root.scale },
  joints: bonesOf(joints),
  world: bonesOf(world),
  grounded,
});
