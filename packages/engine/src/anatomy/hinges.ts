import { radToDeg } from '../core/angles.js';
import { rotateVec3 } from '../core/quat.js';
import type { BoneDef, BoneId, KinematicPose, Rig, Skeleton } from '../core/types.js';
import { cross3, dot3, normalize3, sub3, type Vec3 } from '../core/vec3.js';
import type { Issue } from './issue.js';
import { rangeIssues } from './rom-check.js';
import { isHinge } from './rom.js';

const directionOf = (skeleton: Skeleton, bone: BoneId): Vec3 =>
  normalize3(sub3(skeleton.bones[bone].end, skeleton.bones[bone].start));

/**
 * Signed flexion of a bone away from its parent: the angle between the two
 * bone directions, signed by the child's own flexion axis (carried into world
 * space by the parent's orientation). Positive is the way the joint actually
 * bends - the axis in the rig says which way that is.
 */
const flexion = (skeleton: Skeleton, child: BoneDef, parent: BoneId): number => {
  const from = directionOf(skeleton, parent);
  const to = directionOf(skeleton, child.id);
  const angle = radToDeg(Math.acos(Math.min(1, Math.max(-1, dot3(from, to)))));
  const axis = rotateVec3(skeleton.bones[parent].orientation, child.flexAxis);
  return dot3(cross3(from, to), axis) >= 0 ? angle : -angle;
};

/**
 * Knees and elbows of bones aimed in `world`: nobody wrote their flexion down, so it is
 * measured. Flexion written under `joints` is checked where all authored angles are.
 */
export const aimedHingeIssues = (skeleton: Skeleton, world: KinematicPose['world'], rig: Rig): Issue[] =>
  rig.bones.flatMap((bone) => {
    if (bone.parent === null || world[bone.id] === undefined || !isHinge(bone.id)) return [];
    return rangeIssues(bone.id, 'flex', flexion(skeleton, bone, bone.parent));
  });
