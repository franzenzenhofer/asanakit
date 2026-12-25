import { describe, expect, test } from 'vitest';
import {
  completeSheet, expandSheet, isSymmetric, LANDMARK_IDS, mirrorPose, solvePose,
  type LandmarkId, type PoseSpec, type Skeleton, type Vec3,
} from '@franzenzenhofer/asanakit-engine';
import { bundledLibrary } from '@franzenzenhofer/asanakit';

/** In statures, as section 7 of the format says it. */
const TOLERANCE = 1e-6;

const { poses } = bundledLibrary();
const all = [...poses.values()];

const named = (id: string): PoseSpec => {
  const pose = poses.get(id);
  if (pose === undefined) throw new Error(`No pose "${id}" in the bundled library`);
  return pose;
};

const OTHER: Readonly<Record<string, string>> = { L: 'R', R: 'L' };

/** The mirror image by hand, apart from the engine: names swapped, `x` negated. */
const reflectionOf = ({ landmarks }: Skeleton): ReadonlyMap<LandmarkId, Vec3> =>
  new Map(LANDMARK_IDS.map((id) => {
    const [x, y, z] = landmarks[id];
    return [id.replace(/[LR]$/, (letter) => OTHER[letter] ?? letter) as LandmarkId, [-x, y, z]];
  }));

const farthest = (points: ReadonlyMap<LandmarkId, Vec3>, { landmarks }: Skeleton): number =>
  Math.max(...[...points].map(([id, [x, y, z]]) => Math.hypot(x - landmarks[id][0], y - landmarks[id][1], z - landmarks[id][2])));

describe('mirroring every bundled pose', () => {
  test('solves to the reflection of the solved original', () => {
    const wrong = all.filter((pose) => farthest(reflectionOf(solvePose(pose)), solvePose(mirrorPose(pose))) > TOLERANCE);
    expect(wrong.map(({ id }) => id)).toEqual([]);
  });

  test('twice gives the same document and the same figure', () => {
    for (const pose of all) {
      const twice = mirrorPose(mirrorPose(pose));
      expect(twice).toEqual(pose);
      expect(solvePose(twice)).toEqual(solvePose(pose));
    }
  });
});

test('exactly the asymmetric bundled poses say which side they show', () => {
  expect(all.filter((pose) => isSymmetric(pose) === (pose.shows !== undefined)).map(({ id }) => id)).toEqual([]);
});

test('marichyasana-a with `shows: right` and `side: both` yields "R" for the authored figure', () => {
  const marichi: PoseSpec = { ...named('marichyasana-a'), shows: 'right' };
  const sheet = completeSheet({
    asanakit: 3, kind: 'sheet', id: 's', name: 'S', poses: [marichi],
    sections: [{ name: 'Seated', steps: [{ pose: 'marichyasana-a', side: 'both' }] }],
  });
  const [first, second] = expandSheet(sheet);
  expect([first?.side, first?.pose]).toEqual(['right', marichi]);
  expect([second?.side, second?.pose]).toEqual(['left', mirrorPose(marichi)]);
});
