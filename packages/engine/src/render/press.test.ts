import { describe, expect, test } from 'vitest';
import { lowestPoint, lowestPointOf } from '../core/floor.js';
import { QUAT_IDENTITY, rotateVec3 } from '../core/quat.js';
import { moveSkeleton } from '../core/skeleton.js';
import type { LandmarkId, Skeleton } from '../core/types.js';
import { len3, normalize3, sub3 } from '../core/vec3.js';
import { completePose, type PoseSpecInput } from '../format/index.js';
import { solvePose } from '../solve.js';
import { carryAlong, pressOnFloor } from './press.js';

/** With its lowest place on the floor. */
const standing = (figure: PoseSpecInput['figure'] = {}): Skeleton => {
  const skeleton = solvePose(completePose({ asanakit: 3, kind: 'pose', id: 'test', name: 'Test', figure }));
  return moveSkeleton(skeleton, QUAT_IDENTITY, [0, -lowestPoint(skeleton), 0]);
};

const LYING = standing({ root: { pitch: -90 } });
const PARTS = Object.keys(LYING.landmarks) as LandmarkId[];

describe('a body that rests on the floor', () => {
  const pressed = pressOnFloor(LYING, lowestPointOf);

  test('lies there with every part that is near it', () => {
    const near = PARTS.filter((part) => lowestPointOf(LYING, part) < 0.02);
    expect(near.length).toBeGreaterThan(8);
    for (const part of near.filter((each) => each !== 'neckBase' && each !== 'headTop')) expect(Math.abs(lowestPointOf(pressed, part)), part).toBeLessThan(0.004);
  });

  test('moves only up and down, and no joint by more than a part may be off', () => {
    for (const part of PARTS) {
      const [x, y, z] = sub3(pressed.landmarks[part], LYING.landmarks[part]);
      expect([x, z], part).toEqual([0, 0]);
      expect(Math.abs(y), part).toBeLessThan(0.05);
    }
  });

  test('stays in one piece, with every bone along its own direction', () => {
    for (const { id, parent, attach, dir } of pressed.rig.bones) {
      const bone = pressed.bones[id];
      if (parent !== null) expect(bone.start, id).toEqual(pressed.bones[parent][attach]);
      const [along, way] = [rotateVec3(bone.orientation, dir), normalize3(sub3(bone.end, bone.start))];
      expect(len3(sub3(along, way)), id).toBeLessThan(1e-9);
    }
  });
});

test('what is in the air stays there', () => {
  const floating = moveSkeleton(LYING, QUAT_IDENTITY, [0, 0.05, 0]);
  expect(pressOnFloor(floating, lowestPointOf)).toEqual(floating);
});

test('a part that rises from the floor leaves it little by little', () => {
  const heightOf = (degrees: number): number => lowestPointOf(pressOnFloor(standing({ root: { pitch: -90 }, joints: { thighL: degrees } }), lowestPointOf), 'ankleL');
  const heights = Array.from({ length: 41 }, (_, i) => heightOf(i / 2));
  heights.slice(1).forEach((height, i) => expect(Math.abs(height - (heights[i] as number)), `at ${i / 2} degrees`).toBeLessThan(0.02));
});

describe('a point that is carried along', () => {
  const pressed = pressOnFloor(LYING, lowestPointOf);

  test('goes with a joint that it is on', () => {
    for (const part of PARTS) expect(carryAlong(LYING.landmarks[part], LYING, pressed), part).toEqual(pressed.landmarks[part]);
  });

  test('goes as far as all of them when they go together', () => {
    const moved = moveSkeleton(LYING, QUAT_IDENTITY, [0, 0.3, 0]);
    carryAlong([0.4, 0.2, -0.1], LYING, moved).forEach((value, axis) => expect(value).toBeCloseTo([0.4, 0.5, -0.1][axis] as number, 9));
  });
});
