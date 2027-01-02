/**
 * Whether a hand that carries or holds the back lies on it. A claim like `touch: [handTipR, hipCenter], within: 0.12`
 * measures to the middle of the body, so it also holds for a hand that hangs in the air beside it.
 */
import { bodyPieces, type BoneId, type Ellipsoid, type Skeleton, type Vec3 } from '@franzenzenhofer/asanakit-engine';
import { gapBetween } from './body-overlap.js';

export type Hand = 'handL' | 'handR';

/**
 * How far the middle line of a hand may be from the skin of the trunk, in fractions of stature. The hand is 0.018 thick,
 * so a flat hand is at 0.009; the curved back leaves 0.021 under the wrist in Shoulderstand, the most of all hands that are right.
 */
export const ON_TRUNK = 0.025;

const TRUNK: readonly BoneId[] = ['pelvis', 'spine', 'thorax'];
/** From the wrist to the fingertips, so that a hand that only touches with its fingers does not count. */
const ALONG = [0, 0.25, 0.5, 0.75, 1];

/** Too small to matter, and no direction is lost on it as on a point. */
const DOT = 1e-6;
const dotAt = (centre: Vec3): readonly Ellipsoid[] => [{ centre, orientation: [0, 0, 0, 1], radii: { side: DOT, up: DOT, front: DOT } }];

/** The distance from the skin of the trunk to the place on the middle line of the hand that is farthest from it. */
export const gapToTrunk = (skeleton: Skeleton, hand: Hand): number => {
  const trunk = bodyPieces(skeleton).filter(({ bone }) => TRUNK.includes(bone));
  const { start, end } = skeleton.bones[hand];
  const places = ALONG.map((t): Vec3 => [start[0] + (end[0] - start[0]) * t, start[1] + (end[1] - start[1]) * t, start[2] + (end[2] - start[2]) * t]);
  return Math.max(...places.map((place) => Math.min(...trunk.map(({ ellipsoids }) => gapBetween(dotAt(place), ellipsoids)))));
};
