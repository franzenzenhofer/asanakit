import { conjugateQuat, mulQuat } from '../core/quat.js';
import type { BoneDef, BoneId, JointRotation, KinematicPose, Rig, Skeleton } from '../core/types.js';
import { measuredJointAngles } from './decompose.js';
import type { Issue } from './issue.js';
import { limbJoints } from './limb-fit.js';
import { rangeIssues, WHOLE_DEGREE } from './rom-check.js';
import { CHANNELS } from './rom.js';

/** The neck is measured as a whole in `neck.ts`: neither of its two bones means anything alone. */
const NECK: readonly BoneId[] = ['neck', 'head'];

const measuredIssues = (bone: BoneId, joint: JointRotation): Issue[] =>
  CHANNELS.flatMap((channel) => rangeIssues(bone, channel, joint[channel]).filter((issue) => 'beyond' in issue && issue.beyond > WHOLE_DEGREE));

const trunkJoint = (skeleton: Skeleton, bone: BoneDef, parent: BoneId): JointRotation =>
  measuredJointAngles(bone, mulQuat(conjugateQuat(skeleton.bones[parent].orientation), skeleton.bones[bone.id].orientation));

/**
 * Bones given in `aim`: nobody wrote their joint angles down, so they are measured in the solved figure and compared with
 * the same ranges, with the same severity. The pelvis has no bone to turn against, and angles under `joints` are checked where
 * all authored ones are. `limb-fit.ts` says what counts as an angle where no `twist` is written.
 */
export const aimedJointIssues = (skeleton: Skeleton, aim: KinematicPose['aim'], rig: Rig): Issue[] => {
  const limbs = limbJoints(skeleton, aim, rig);
  return rig.bones.flatMap((bone) => {
    if (bone.parent === null || aim[bone.id] === undefined || NECK.includes(bone.id)) return [];
    return measuredIssues(bone.id, limbs.get(bone.id) ?? trunkJoint(skeleton, bone, bone.parent));
  });
};
