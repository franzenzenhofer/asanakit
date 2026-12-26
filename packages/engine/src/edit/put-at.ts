/**
 * Bringing a hand, a foot, an elbow or a knee to a place it can get to. `dragLandmark` points a limb that is too short at its
 * target, and the hand stays in the air. On the floor there is mostly a nearer place that the limb does reach.
 */
import { contactIssues } from '../anatomy/ground.js';
import type { LandmarkId } from '../core/types.js';
import { add3, len3, scale3, sub3, type Vec3 } from '../core/vec3.js';
import type { PoseSpecInput } from '../format/index.js';
import { dragLandmark, type DragLandmark, type DragOptions } from './drag.js';
import { limbPointOf, twoBonesOf } from './limb.js';
import type { Posture } from './posture.js';
import { limbOf } from './read-limb.js';
import { closestReach, farthestReach } from './two-bone-ik.js';

/** One call goes all the way: a fix is a tap, not a finger that is followed. */
const WHOLE_WAY = 180;

/** At the same height, the place nearest to `target` that is between these distances from the start of a limb. */
export const nearestAtHeight = (target: Vec3, start: Vec3, { min, max }: { min: number; max: number }): Vec3 => {
  const under: Vec3 = [start[0], target[1], start[2]];
  const height = start[1] - target[1];
  const [least, most] = [min, max].map((reach) => Math.sqrt(Math.max(0, reach ** 2 - height ** 2))) as [number, number];
  const way = sub3(target, under);
  const distance = len3(way);
  const allowed = Math.min(most, Math.max(least, distance));
  return allowed === distance || distance === 0 ? target : add3(under, scale3(way, allowed / distance));
};

/** Where a hand or foot gets to of a place it should be. An elbow or a knee, and a limb held by its elbow, points there. */
const placeFor = (posture: Posture, landmark: DragLandmark, target: Vec3, planted: readonly LandmarkId[]): Vec3 => {
  const point = limbPointOf(landmark);
  if (point === null || point.joint === 'middle') return target;
  const limb = limbOf(posture, point.root);
  const isHeld = planted.some((id) => limbPointOf(id)?.root === point.root && limbPointOf(id)?.joint === 'middle');
  if (isHeld) return target;
  const bones = twoBonesOf(limb, point.joint);
  return nearestAtHeight(target, limb.start, { min: closestReach(bones), max: farthestReach(bones) });
};

export type PutOptions = Required<Omit<DragOptions, 'maxTurn' | 'start'>>;

/** The pose with a landmark at a place in the room, or as near to it as the limb gets at the same height. */
export const putAt = (posture: Posture, landmark: DragLandmark, target: Vec3, options: PutOptions): PoseSpecInput =>
  dragLandmark(posture.pose, landmark, placeFor(posture, landmark, target, options.planted), { ...options, maxTurn: WHOLE_WAY });

/** The floor contacts of a pose that are on the floor. One that is in the air holds nothing. */
export const onFloorIn = ({ pose: { contact = [] }, skeleton }: Posture): readonly LandmarkId[] =>
  contact.filter((landmark) => contactIssues(skeleton, [landmark]).length === 0);
