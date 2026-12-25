import { DEFAULT_RIG } from '../core/rig.js';
import { solveSkeleton } from '../core/skeleton.js';
import { LANDMARK_IDS, mirrorId, sideOf, type LandmarkId, type Rig } from '../core/types.js';
import { resolveFigure, type PoseSpec } from '../format/index.js';
import { issueOf } from './issue-message.js';
import type { Issue } from './issue.js';

/** In statures. What rounding leaves between the two sides is ten billion times smaller. */
const SYMMETRY_TOLERANCE = 1e-6;

interface Offset {
  readonly landmark: LandmarkId;
  readonly distance: number;
}

/**
 * The landmark that is farthest from where the mirror image of the figure has it. Where the figure stands in the room
 * and which way it faces there does not count; how the body is tipped does, because a body lying on its side has a side.
 */
const farthestFromMirrorImage = ({ figure }: PoseSpec, rig: Rig): Offset => {
  const centred = { ...figure, grounded: false, root: { ...figure.root, yaw: 0, position: [0, 0, 0] as [number, number, number] } };
  const { landmarks } = solveSkeleton(resolveFigure(centred), rig);
  const offsets = LANDMARK_IDS.map((landmark): Offset => {
    const [x, y, z] = landmarks[landmark];
    const [otherX, otherY, otherZ] = landmarks[mirrorId(landmark)];
    return { landmark, distance: Math.hypot(x + otherX, y - otherY, z - otherZ) };
  });
  return offsets.reduce((farthest, offset) => (offset.distance > farthest.distance ? offset : farthest));
};

/** Whether the solved figure is its own mirror image, so that the asana has no left and no right side. */
export const isSymmetric = (pose: PoseSpec, rig: Rig = DEFAULT_RIG): boolean =>
  farthestFromMirrorImage(pose, rig).distance <= SYMMETRY_TOLERANCE;

/** `shows` must be there exactly when the figure has a side to show: the L and R of a printed sheet come from it. */
export const sideIssues = (pose: PoseSpec, rig: Rig): Issue[] => {
  const { shows } = pose;
  const { landmark, distance } = farthestFromMirrorImage(pose, rig);
  const symmetric = distance <= SYMMETRY_TOLERANCE;
  if (symmetric && shows !== undefined) return [issueOf({ code: 'side-needless', severity: 'error', shows })];
  if (symmetric || shows !== undefined) return [];
  return [issueOf({ code: 'side-missing', severity: 'error', landmark, side: sideOf(landmark), distance })];
};
