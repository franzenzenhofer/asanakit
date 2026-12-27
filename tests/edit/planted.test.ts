/** A pull keeps what is planted on the floor, measured as lint measures it. */
import { describe, expect, it } from 'vitest';
import {
  completePose, dragLandmark, LANDMARK_IDS, solvePose, touchingOf, type DragLandmark, type LandmarkId, type PoseSpec, type PoseSpecInput, type Skeleton, type Vec3,
} from '@franzenzenhofer/asanakit-engine';
import { bundledLibrary } from '@franzenzenhofer/asanakit';

const poses = [...bundledLibrary().poses.values()];

const solved = (pose: PoseSpecInput): Skeleton => solvePose(completePose(pose));

const WAYS: readonly Vec3[] = [[0, -0.2, 0], [0, 0.2, 0], [0.2, 0, 0], [-0.2, 0, 0], [0, 0, 0.2], [0, 0, -0.2]];

const HEAD: readonly LandmarkId[] = ['headTop', 'headCenter'];

/** Whoever pulls one of these lets go of all of them. */
const LET_GO: readonly (readonly DragLandmark[])[] = [
  ['wristL', 'handTipL'], ['wristR', 'handTipR'], ['ankleL', 'toeL'], ['ankleR', 'toeR'], ['headTop', 'headCenter'],
];
const PARTS: readonly DragLandmark[] = [...LET_GO.flat(), 'elbowL', 'elbowR', 'kneeL', 'kneeR', 'hipCenter', 'hipJointL', 'hipJointR'];

/** Which of these landmarks are on the floor before a pull and not after it. */
const lost = (pose: PoseSpec, landmark: DragLandmark, way: Vec3, planted: readonly LandmarkId[] = pose.contact): readonly LandmarkId[] => {
  const before = solved(pose);
  const [x, y, z] = before.landmarks[landmark];
  const after = solved(dragLandmark(pose, landmark, [x + way[0], y + way[1], z + way[2]], { maxTurn: 180, planted }));
  const own: readonly LandmarkId[] = LET_GO.find((parts) => parts.includes(landmark)) ?? [landmark];
  const still = touchingOf(after, planted);
  return touchingOf(before, planted).filter((id) => !still.includes(id) && !own.includes(id));
};

describe('what is on the floor in a bundled pose', () => {
  it.each(['headTop', 'headCenter'] as const)('stays there when the %s is pulled down or any other way', (landmark) => {
    const all = poses.flatMap((pose) => WAYS.map((way) => ({ id: pose.id, way: way.join(' '), lost: lost(pose, landmark, way) })));
    expect(all.filter((pull) => pull.lost.length > 0)).toEqual([]);
  });

  // Down, and one more way for each part and pose.
  it.each(PARTS.filter((part) => !HEAD.includes(part)).map((part, k) => [part, k] as const))('stays there when the %s is pulled', (part, k) => {
    const all = poses.flatMap((pose, i) =>
      [WAYS[0] as Vec3, WAYS[1 + ((i + k) % 5)] as Vec3].map((way) => ({ id: pose.id, way: way.join(' '), lost: lost(pose, part, way) })));
    expect(all.filter((pull) => pull.lost.length > 0)).toEqual([]);
  });

  // The skin of the lower neck goes a little with the head.
  it('stays there when it is the base of the neck', () => {
    const everything = LANDMARK_IDS.filter((id) => !HEAD.includes(id));
    const all = poses.flatMap((pose) => WAYS.concat([[0, 0.3, 0.3], [0.2, 0.3, 0.1], [0, 0.3, -0.3]]).map((way) =>
      ({ id: pose.id, way: way.join(' '), lost: lost(pose, 'headCenter', way, everything) })));
    expect(all.filter((pull) => pull.lost.length > 0)).toEqual([]);
  });
});
