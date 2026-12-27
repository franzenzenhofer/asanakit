import { describe, expect, it } from 'vitest';
import { touchingOf } from '../anatomy/ground.js';
import { lowestPoint, lowestPointOf } from '../core/floor.js';
import { LANDMARK_IDS, type LandmarkId, type Skeleton } from '../core/types.js';
import { add3, type Vec3 } from '../core/vec3.js';
import { completePose, type PoseSpecInput } from '../format/index.js';
import { solvePose } from '../solve.js';
import { blankPose } from './blank.js';
import { dragLandmark } from './drag.js';
import type { HeadPoint } from './drag-head.js';

const BODY: readonly LandmarkId[] = LANDMARK_IDS.filter((id) => id !== 'headTop' && id !== 'headCenter');

/** Flat on the back or on the front, with a head that is a little off the floor. */
const lying = (side: 'back' | 'front'): PoseSpecInput => ({
  ...blankPose(), contact: [...BODY], figure: { root: { pitch: side === 'back' ? -90 : 90 }, joints: { spine: 8, neck: side === 'back' ? 20 : -20 } },
});

const solved = (pose: PoseSpecInput): Skeleton => solvePose(completePose(pose));

const pulled = (pose: PoseSpecInput, point: HeadPoint, way: Vec3): PoseSpecInput =>
  dragLandmark(pose, point, add3(solved(pose).landmarks[point], way), { maxTurn: 180 });

const heightOfSkull = (skeleton: Skeleton): number => lowestPointOf(skeleton, 'headCenter') - lowestPoint(skeleton);

describe('a head that is pulled down', () => {
  it.each([['back', 'headCenter'], ['back', 'headTop'], ['front', 'headCenter'], ['front', 'headTop']] as const)(
    'by somebody who lies on the %s, at the %s, stops where the skull meets the floor, and the body stays on it', (side, point) => {
      const pose = lying(side);
      const [before, after] = [solved(pose), solved(pulled(pose, point, [0, -0.2, 0]))];
      expect(heightOfSkull(before)).toBeGreaterThan(0.02);
      expect(heightOfSkull(after)).toBeLessThan(0.004);
      expect(touchingOf(after, BODY)).toEqual(touchingOf(before, BODY));
    });

  it('goes only a part of the way where the skin of the shoulders would go along with the neck and off the floor', () => {
    const pose: PoseSpecInput = { ...lying('back'), figure: { root: { pitch: -90 }, joints: { spine: 3, neck: 20 } } };
    const [before, after] = [solved(pose), solved(pulled(pose, 'headCenter', [0, -0.2, 0]))];
    expect(touchingOf(before, BODY)).toContain('shoulderL');
    expect(touchingOf(after, BODY)).toEqual(touchingOf(before, BODY));
    expect(heightOfSkull(after)).toBeLessThan(heightOfSkull(before) / 2);
  });

  it('comes to rest there', () => {
    let pose = lying('back');
    const target = add3(solved(pose).landmarks.headCenter, [0, -0.2, 0]);
    for (let call = 0; call < 8; call += 1) pose = dragLandmark(pose, 'headCenter', target);
    expect(dragLandmark(pose, 'headCenter', target)).toBe(pose);
  });

  it('stays in the middle of a body that is the same on both sides', () => {
    for (const way of [[0, -0.2, 0], [0, 0.1, 0], [0, 0, 0.3]] as const) {
      expect(Math.abs(solved(pulled(lying('back'), 'headCenter', way)).landmarks.headTop[0])).toBeLessThan(1e-9);
    }
  });
});
