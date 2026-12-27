/**
 * The fix for a hand or a foot that the pose calls a floor contact and that is in the air.
 *
 * The floor does not move under it. No pull goes below the floor, so the figure is not lifted by more than whole degrees miss;
 * and the point comes to rest where lint takes it for a floor contact, so a second call finds no fault.
 */
import { touchingOf } from '../anatomy/ground.js';
import type { Issue } from '../anatomy/issue.js';
import { isSymmetric } from '../anatomy/symmetry.js';
import { degToRad } from '../core/angles.js';
import { axisAngleDeg, rotateVec3 } from '../core/quat.js';
import { sideOf, type LandmarkId } from '../core/types.js';
import { add3, scale3, type Vec3 } from '../core/vec3.js';
import { completePose, requireWhole, type PoseSpecInput } from '../format/index.js';
import { figureOf } from './bone.js';
import type { DragLandmark } from './drag.js';
import { issuesOf, noFix, raisedIn, type PoseFix } from './fix.js';
import { limbPointOf } from './limb.js';
import { postureOf, type Posture } from './posture.js';
import { onFloorIn, putAt, type PutOptions } from './put-at.js';

type EndPoint = Extract<DragLandmark, `${'wrist' | 'handTip' | 'ankle' | 'toe'}${string}`>;

const isEndPoint = (landmark: LandmarkId): landmark is EndPoint => {
  const joint = limbPointOf(landmark)?.joint;
  return joint === 'wrist' || joint === 'tip';
};

/** How far from the point below, in statures, the floor is tried. */
const DISTANCES = [0.05, 0.1, 0.2];

/** And in which directions, in degrees from straight outward to the front: outward first and inward last. */
const DIRECTIONS = [0, 45, -45, 90, -90, 135, -135, 180];

/** A place on the floor, seen from the point straight below, in statures. */
interface Place {
  readonly outward: number;
  readonly forward: number;
}

/** The point straight below, and places around it, the nearest first: a joint, the trunk or a claim can be in the way of one. */
const PLACES: readonly Place[] = [{ outward: 0, forward: 0 }, ...DISTANCES.flatMap((distance) =>
  DIRECTIONS.map((degrees): Place =>
    ({ outward: distance * Math.cos(degToRad(degrees)), forward: distance * Math.sin(degToRad(degrees)) })))];

/** The way to a place through the room. It counts from the body, so left and right are mirror images, whichever way the figure faces. */
const wayTo = ({ outward, forward }: Place, { pose, skeleton }: Posture, landmark: EndPoint): Vec3 => {
  const toLeft = sideOf(landmark) === 'left' ? outward : -outward;
  return rotateVec3(axisAngleDeg([0, 1, 0], figureOf(pose).root?.yaw ?? 0), scale3([toLeft, 0, forward], skeleton.scale));
};

const isInTheAir = (landmark: LandmarkId) => (issue: Issue): boolean =>
  issue.code === 'contact-off-ground' && issue.landmark === landmark;

/** The poses with the point on the floor, the shortest way first. Only as many are made as somebody asks for. */
function* putDown(posture: Posture, landmark: EndPoint, options: PutOptions): Generator<PoseSpecInput> {
  const { landmarks, bounds } = posture.skeleton;
  const [x, , z] = landmarks[landmark];
  for (const place of PLACES) {
    const pose = putAt(posture, landmark, add3([x, bounds.minY, z], wayTo(place, posture, landmark)), options);
    const { skeleton } = postureOf(pose);
    if (touchingOf(skeleton, [landmark]).length > 0) yield pose;
  }
}

/**
 * The pose with a hand or foot on the floor that should be there and is not, moved the shortest way that brings no other fault.
 * `landmark` is a wrist, a fingertip, an ankle or a toe. Elbow and knee follow, the rest of the body and what is planted stay.
 * A figure that is the same on both sides stays so: both hands or both feet go down.
 *
 * Not repaired is a point that is in place or that `contact` does not name (`no-fault`), any other part of the body
 * (`not-hand-or-foot`), one that does not get to the floor (`out-of-reach`), and one that gets there only at the price of another
 * finding of lint, a false line of `expect` included (`new-fault`).
 */
export const reachContact = (pose: PoseSpecInput, landmark: LandmarkId): PoseFix => {
  requireWhole(pose, 'a fix');
  if (!isEndPoint(landmark)) return noFix('not-hand-or-foot');
  const before = issuesOf(pose);
  if (!before.some(isInTheAir(landmark))) return noFix('no-fault');
  const posture = postureOf(pose);
  const options = { planted: onFloorIn(posture), bothSides: isSymmetric(completePose(pose)) };
  let nearest: readonly Issue[] | null = null;
  for (const next of putDown(posture, landmark, options)) {
    const raised = raisedIn(issuesOf(next), before);
    if (raised.length === 0) return { fixed: true, pose: next };
    nearest ??= raised;
  }
  return nearest === null ? noFix('out-of-reach') : noFix('new-fault', nearest);
};
