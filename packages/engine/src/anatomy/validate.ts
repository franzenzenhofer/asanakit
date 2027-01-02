import { DEFAULT_RIG } from '../core/rig.js';
import { solveSkeleton } from '../core/skeleton.js';
import type { Rig } from '../core/types.js';
import { resolveFigure, type PoseSpec } from '../format/index.js';
import { aimedJointIssues } from './aimed-check.js';
import { expectIssues } from './expect.js';
import { saidOfFoldedLeg } from './folded-leg.js';
import { contactIssues, groundIssues } from './ground.js';
import type { Issue } from './issue.js';
import { cervicalIssues } from './neck.js';
import { authoredJointIssues } from './rom-check.js';
import { sideIssues } from './symmetry.js';

/** Check a pose against the limits of an actual body, and what it says about itself against its figure. Empty result means it is sound. */
export const validatePose = (pose: PoseSpec, rig: Rig = DEFAULT_RIG): Issue[] => {
  const figure = resolveFigure(pose.figure);
  const skeleton = solveSkeleton(figure, rig);
  return [
    ...[...authoredJointIssues(figure.joints), ...aimedJointIssues(skeleton, figure.aim, rig)].map(saidOfFoldedLeg(skeleton)),
    ...cervicalIssues(skeleton),
    ...groundIssues(skeleton),
    ...contactIssues(skeleton, pose.contact),
    ...expectIssues({ skeleton, yaw: pose.figure.root.yaw }, pose.expect),
    ...sideIssues(pose, rig),
  ];
};
