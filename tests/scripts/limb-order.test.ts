import { describe, expect, test } from 'vitest';
import { bundledLibrary } from '@franzenzenhofer/asanakit';
import { mirrorPose, solvePose } from '@franzenzenhofer/asanakit-engine';
import { crossingOf, factsOf, misfits } from '../../scripts/limb-order.js';
import { poseFixture } from './overlap-fixtures.js';

/** Goes away from the one who looks. */
const LOWER = { start: [0, 0, 1], end: [0, 0, -1] } as const;

describe('two lines that cross', () => {
  test('pass on the left when the upper one points to the left, and then from the upper one too', () => {
    const upper = { start: [1, 0.05, 0], end: [-1, 0.05, 0] } as const;
    expect(crossingOf(LOWER, upper)).toBeGreaterThan(0.3);
    expect(crossingOf(upper, LOWER)).toBeGreaterThan(0.3);
  });

  test('pass on the other side when the upper one has slipped through the lower one', () => {
    expect(crossingOf(LOWER, { start: [1, -0.05, 0], end: [-1, -0.05, 0] })).toBeLessThan(-0.3);
  });

  test('do not pass each other when they lie side by side', () => {
    expect(crossingOf(LOWER, { start: [0.1, 0, 1], end: [0.1, 0, -1] })).toBeCloseTo(0, 6);
  });
});

describe('the facts about a figure', () => {
  const lotus = bundledLibrary().poses.get('padmasana')!;

  test('are none for one that stands', () => {
    expect(factsOf(poseFixture({}))).toEqual({});
    expect(misfits(poseFixture({}))).toEqual([]);
  });

  test('fit the figure they are from, and not its mirror image', () => {
    const facts = factsOf(solvePose(lotus));
    expect(Object.keys(facts)).toContain('shinL shinR');
    expect(misfits(solvePose(lotus), facts)).toEqual([]);
    expect(misfits(solvePose(mirrorPose(lotus)), facts)).toContain('shinL shinR: should pass on the left, and pass on the right');
  });

  test('are asked for where limbs cross clearly, and say when limbs have come apart', () => {
    expect(misfits(solvePose(lotus))).toContain('shinL shinR: cross on the left, and there is no fact about it');
    expect(misfits(poseFixture({}), { 'shinL shinR': 'left' })).toEqual(['shinL shinR: should pass on the left, and do not pass each other']);
  });
});
