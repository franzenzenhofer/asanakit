import { describe, expect, test } from 'vitest';
import type { LandmarkId } from '../core/types.js';
import { completePose, type PoseSpec, type PoseSpecInput } from '../format/index.js';
import { solvePose } from '../solve.js';
import { setInPicture } from './figure-solids.js';
import { groundedParts } from './lines-on-floor.js';
import { resolveStyle } from './styles.js';

const poseOf = (said: Partial<PoseSpecInput>): PoseSpec => completePose({ asanakit: 4, kind: 'pose', id: 'test', name: 'Test', ...said });
const LINES = resolveStyle('blueprint');
const HALF = LINES.figure.strokeWidth / 2;

/** Lying on the back with one knee bent a little. */
const lying = (flex: number, contact: LandmarkId[] = []): PoseSpec =>
  poseOf({ figure: { root: { pitch: -90 }, joints: { thighL: flex } }, contact });
const heightOf = (pose: PoseSpec, part: LandmarkId): number => setInPicture(solvePose(pose), LINES, pose).landmarks[part][1];

describe('the parts that a pose says are on the floor', () => {
  test('are those in `contact` and those of its claims, on both sides of a figure that has no side of its own', () => {
    const claims: Partial<PoseSpecInput> = { contact: ['toeL'], expect: [{ onFloor: 'kneeL' }] };
    expect([...groundedParts(poseOf(claims))].sort()).toEqual(['kneeL', 'kneeR', 'toeL']);
    expect([...groundedParts(poseOf({ ...claims, shows: 'left' }))].sort()).toEqual(['kneeL', 'toeL']);
  });

  test('are not those that may have more air under them than what lies on the floor', () => {
    expect([...groundedParts(poseOf({ expect: [{ onFloor: 'ankleR', within: 0.09 }] }))]).toEqual([]);
  });
});

describe('the lines of a figure on the floor', () => {
  test('go down where the pose says that a part is there, and only there', () => {
    const solved = solvePose(lying(4)).landmarks.ankleL[1];
    expect(solved).toBeGreaterThan(2 * HALF);
    expect(heightOf(lying(4, ['ankleL']), 'ankleL')).toBeLessThan(HALF);
    expect(heightOf(lying(4), 'ankleL')).toBeCloseTo(solved, 3);
  });

  test('leave what is in the air where it is', () => {
    const pose = lying(30, ['ankleL']);
    expect(heightOf(pose, 'ankleL')).toBeCloseTo(solvePose(pose).landmarks.ankleL[1], 3);
  });

  test('let a part that rises go little by little', () => {
    const heights = Array.from({ length: 41 }, (_, i) => heightOf(lying(i / 4, ['ankleL']), 'ankleL'));
    heights.slice(1).forEach((height, i) => expect(Math.abs(height - (heights[i] as number)), `at ${i / 4} degrees`).toBeLessThan(0.02));
  });
});
