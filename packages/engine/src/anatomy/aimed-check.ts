import { conjugateQuat, mulQuat } from '../core/quat.js';
import type { BoneDef, BoneId, JointRotation, KinematicPose, Rig, Skeleton } from '../core/types.js';
import { measuredJointAngles } from './decompose.js';
import { issueOf } from './issue-message.js';
import type { Issue } from './issue.js';
import { limbJoints } from './limb-fit.js';
import { rangeIssues } from './rom-check.js';
import { CHANNELS, isHinge, type Channel } from './rom.js';

/** Directions are written in whole degrees, so an angle between two of them is not known better than this. */
const WHOLE_DEGREE = 1;

/** The neck is measured as a whole in `neck.ts`: neither of its two bones means anything alone. */
const NECK: readonly BoneId[] = ['neck', 'head'];

/**
 * A knee or an elbow bent the wrong way is an error, as it always was. Everything else is a warning, however far, because
 * bundled poses still do it: docs/roadmap/E6-lint-findings.md lists them. When epic E6 has emptied that list, the
 * severity is the one of an authored angle and this exception goes (E6-20).
 */
const severityOf = ({ severity }: Issue, bone: BoneId, channel: Channel): Issue['severity'] =>
  isHinge(bone) && channel === 'flex' ? severity : 'warning';

const measuredIssues = (bone: BoneId, joint: JointRotation): Issue[] =>
  CHANNELS.flatMap((channel) => rangeIssues(bone, channel, joint[channel]).flatMap((issue) =>
    'beyond' in issue && issue.beyond > WHOLE_DEGREE ? [issueOf({ ...issue, severity: severityOf(issue, bone, channel) })] : []));

const trunkJoint = (skeleton: Skeleton, bone: BoneDef, parent: BoneId): JointRotation =>
  measuredJointAngles(bone, mulQuat(conjugateQuat(skeleton.bones[parent].orientation), skeleton.bones[bone.id].orientation));

/**
 * Bones given in `aim`: nobody wrote their joint angles down, so they are measured in the solved figure and compared with
 * the same ranges. The pelvis has no bone to turn against, and angles under `joints` are checked where all authored ones
 * are. `limb-fit.ts` says what counts as an angle where no `twist` is written.
 */
export const aimedJointIssues = (skeleton: Skeleton, aim: KinematicPose['aim'], rig: Rig): Issue[] => {
  const limbs = limbJoints(skeleton, aim, rig);
  return rig.bones.flatMap((bone) => {
    if (bone.parent === null || aim[bone.id] === undefined || NECK.includes(bone.id)) return [];
    return measuredIssues(bone.id, limbs.get(bone.id) ?? trunkJoint(skeleton, bone, bone.parent));
  });
};
