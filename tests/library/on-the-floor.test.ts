/** A part that a pose names in `contact` carries the body. So a style with a body draws it on the floor, neither over it nor in it. */
import { describe, expect, test } from 'vitest';
import { bundledLibrary } from '@franzenzenhofer/asanakit';
import {
  figureSolids, type LandmarkId, lowestHeight, lowestPointOf, type PoseSpec, setOnFloor, type Skeleton, solvePose, type Style, type StyleId, STYLES,
} from '@franzenzenhofer/asanakit-engine';

const poses = [...bundledLibrary().poses.values()];

/** In statures. At the height of a phone this is two pixels, about as wide as the line of the floor. */
const MOST = 0.005;

/** These lie on any side of theirs, and a style draws the head a little larger than the body has it. */
const WHOLE: Readonly<Partial<Record<LandmarkId, string>>> = {
  headCenter: 'bone:head', headTop: 'bone:head', handTipL: 'bone:handL', handTipR: 'bone:handR',
};

const heightOf = (part: LandmarkId, skeleton: Skeleton, style: Style): number => {
  const solids = figureSolids(skeleton, style).filter((solid) => solid.part === WHOLE[part]);
  if (solids.length > 0) return Math.min(...solids.map(({ ellipsoids, outline }) => lowestHeight(ellipsoids) - (outline?.thickness ?? 0)));
  return lowestPointOf(skeleton, part) - (style.figure.body === 'outline' ? style.figure.strokeWidth / 2 : 0);
};

const offFloor = (pose: PoseSpec, style: Style): string[] => {
  const skeleton = setOnFloor(solvePose(pose), style);
  return pose.contact.map((part) => [part, heightOf(part, skeleton, style) / skeleton.scale] as const)
    .filter(([, height]) => Math.abs(height) > MOST)
    .map(([part, height]) => `${pose.id}: ${part} at ${height.toFixed(4)}`);
};

const withBody = (Object.keys(STYLES) as StyleId[]).filter((id) => STYLES[id].figure.body !== 'line');

describe.each(withBody)('in the style %s', (id) => {
  test('every part of every pose that carries the body is on the floor', () => {
    expect(poses.flatMap((pose) => offFloor(pose, STYLES[id]))).toEqual([]);
  });
});
