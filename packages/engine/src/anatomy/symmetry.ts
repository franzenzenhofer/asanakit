import { bodyPoint, OUTER_TOES, THUMB } from '../core/body.js';
import { headFrame } from '../core/head.js';
import { DEFAULT_RIG } from '../core/rig.js';
import { solveSkeleton } from '../core/skeleton.js';
import { LANDMARK_IDS, mirrorId, sideOf, type LandmarkId, type Rig, type Skeleton } from '../core/types.js';
import type { Vec3 } from '../core/vec3.js';
import { resolveFigure, type PoseSpec } from '../format/index.js';
import { issueOf } from './issue-message.js';
import type { Issue } from './issue.js';

/** In statures. What rounding leaves between the two sides is ten billion times smaller. */
const SYMMETRY_TOLERANCE = 1e-6;

/**
 * What shows how a hand, a foot or the head is turned, by the landmark it is nearest to: the thumb, the outer toes and the face. All
 * landmarks lie on the lines of the bones, so a palm that is turned moves none of them.
 */
const TURNED: Readonly<Partial<Record<LandmarkId, (skeleton: Skeleton) => Vec3>>> = {
  handTipL: ({ bones, scale }) => bodyPoint(bones.handL, THUMB, scale),
  handTipR: ({ bones, scale }) => bodyPoint(bones.handR, THUMB, scale),
  toeL: ({ bones, scale }) => bodyPoint(bones.footL, OUTER_TOES, scale),
  toeR: ({ bones, scale }) => bodyPoint(bones.footR, OUTER_TOES, scale),
  headCenter: (skeleton) => headFrame(skeleton).nose,
};

interface Offset {
  readonly landmark: LandmarkId;
  readonly distance: number;
}

/**
 * The landmark that is farthest from where the mirror image of the figure has it, itself or what is turned there. Where the figure stands in the room
 * and which way it faces there does not count; how the body is tipped does, because a body lying on its side has a side.
 */
const farthestFromMirrorImage = ({ figure }: PoseSpec, rig: Rig): Offset => {
  const centred = { ...figure, grounded: false, root: { ...figure.root, yaw: 0, position: [0, 0, 0] as [number, number, number] } };
  const skeleton = solveSkeleton(resolveFigure(centred), rig);
  const offsetOf = (landmark: LandmarkId, pointOf: (id: LandmarkId) => Vec3): Offset => {
    const [[x, y, z], [otherX, otherY, otherZ]] = [pointOf(landmark), pointOf(mirrorId(landmark))];
    return { landmark, distance: Math.hypot(x + otherX, y - otherY, z - otherZ) };
  };
  const offsets = [
    ...LANDMARK_IDS.map((id) => offsetOf(id, (point) => skeleton.landmarks[point])),
    ...LANDMARK_IDS.filter((id) => TURNED[id] !== undefined).map((id) => offsetOf(id, (point) => (TURNED[point] as (one: Skeleton) => Vec3)(skeleton))),
  ];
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
