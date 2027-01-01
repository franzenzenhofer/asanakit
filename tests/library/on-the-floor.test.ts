/** A part that a pose names in `contact` carries the body. So a style with a body draws it on the floor, neither over it nor in it. */
import { describe, expect, test } from 'vitest';
import { bundledLibrary } from '@franzenzenhofer/asanakit';
import {
  figureSolids, type LandmarkId, lowestHeight, lowestPointOf, type PoseSpec, setInPicture, setOnFloor, type Skeleton, solvePose, type Style, type StyleId, STYLES,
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

const HEAD: readonly LandmarkId[] = ['headCenter', 'headTop'];

/** The line of a foot ends at the outer toes, beside these, so what is drawn of it is looked at in tests/render/floor-line.test.ts. */
const TOES: readonly LandmarkId[] = ['toeL', 'toeR'];

describe.each((Object.keys(STYLES) as StyleId[]).filter((id) => STYLES[id].figure.body === 'line'))('in the style %s', (id) => {
  const heads = poses.map((pose) => {
    const skeleton = setInPicture(solvePose(pose), STYLES[id], pose);
    return { pose, height: heightOf('headCenter', skeleton, STYLES[id]) / skeleton.scale };
  });

  test('every head that carries the body is on the floor with its outline', () => {
    const off = heads.filter(({ pose, height }) => pose.contact.some((part) => HEAD.includes(part)) && Math.abs(height) > MOST);
    expect(off.map(({ pose, height }) => `${pose.id}: ${height.toFixed(4)}`)).toEqual([]);
  });

  test('no head goes through the floor', () => {
    expect(heads.filter(({ height }) => height < -MOST).map(({ pose, height }) => `${pose.id}: ${height.toFixed(4)}`)).toEqual([]);
  });

  test('every other part that is on the line of the floor stays on it', () => {
    const line = STYLES[id].figure.strokeWidth / 2;
    const moved = poses.flatMap((pose) => {
      const solved = solvePose(pose);
      const drawn = setInPicture(solved, STYLES[id], pose);
      return (Object.keys(solved.landmarks) as LandmarkId[]).filter((part) => ![...HEAD, ...TOES].includes(part) && solved.landmarks[part][1] < line * solved.scale)
        .filter((part) => Math.abs(drawn.landmarks[part][1]) > (line + MOST) * solved.scale).map((part) => `${pose.id}: ${part}`);
    });
    expect(moved).toEqual([]);
  });
});
