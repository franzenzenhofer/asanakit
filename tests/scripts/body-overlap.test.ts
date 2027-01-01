import { describe, expect, test } from 'vitest';
import type { Ellipsoid, Vec3 } from '@franzenzenhofer/asanakit-engine';
import { poseFixture } from './overlap-fixtures.js';
import { overlapDepth, overlapsOf } from '../../scripts/body-overlap.js';
import { outsideBase } from '../../scripts/balance.js';

const ball = (centre: Vec3, radius: number): Ellipsoid =>
  ({ centre, orientation: [0, 0, 0, 1], radii: { side: radius, front: radius, up: radius } });

describe('how deep two solids go into each other', () => {
  test('two balls: the sum of the radii less the distance', () => {
    expect(overlapDepth([ball([0, 0, 0], 0.04)], [ball([0.03, 0.02, 0.01], 0.03)])).toBeCloseTo(0.07 - Math.hypot(0.03, 0.02, 0.01), 4);
  });

  test('two limbs that cross: the sum of the radii less the distance of their middle lines', () => {
    const arm = [ball([-0.1, 0, 0], 0.02), ball([0.1, 0, 0], 0.02)];
    const leg = [ball([0, -0.2, 0.015], 0.03), ball([0, 0.2, 0.015], 0.03)];
    expect(overlapDepth(arm, leg)).toBeCloseTo(0.035, 4);
  });

  test('nothing for two that are apart, however near', () => {
    expect(overlapDepth([ball([0, 0, 0], 0.02)], [ball([0.0401, 0, 0], 0.02)])).toBe(0);
  });
});

describe('a figure', () => {
  test('that stands with the arms out to the sides goes into itself nowhere', () => {
    expect(overlapsOf(poseFixture({ upperArmL: { abduct: 90 }, upperArmR: { abduct: 90 } }))).toEqual([]);
  });

  test('with one straight leg swung through the other says which parts, the deepest first', () => {
    const [deepest] = overlapsOf(poseFixture({ upperArmL: { abduct: 90 }, upperArmR: { abduct: 90 }, thighL: { abduct: -24 } }));
    expect([deepest?.parts, (deepest?.depth ?? 0) > 0.02]).toEqual([['shinL', 'shinR'], true]);
  });
});

test('the weight of a figure on both feet is over them, and that of one that leans far forward from the ankles is not', () => {
  expect(outsideBase(poseFixture({}))).toBe(0);
  expect(outsideBase(poseFixture({}, 40))).toBeGreaterThan(0.1);
});
