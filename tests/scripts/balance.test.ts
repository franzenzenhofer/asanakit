import { describe, expect, test } from 'vitest';
import { poseFixture } from './overlap-fixtures.js';
import { centreOfMass, outsideBase, SHARES } from '../../scripts/balance.js';

test('the shares of the mass make a whole body, and its middle is at the height of the hips', () => {
  expect(SHARES.reduce((sum, { mass }) => sum + mass, 0)).toBeCloseTo(100, 1);
  const standing = poseFixture({});
  const [across, up] = centreOfMass(standing);
  expect(across).toBeCloseTo(0, 6);
  expect(up - standing.landmarks.hipCenter[1]).toBeGreaterThan(0);
  expect(up - standing.landmarks.hipCenter[1]).toBeLessThan(0.1);
});

describe('the weight of a figure', () => {
  test('on both feet is over them', () => {
    expect(outsideBase(poseFixture({}))).toBe(0);
  });

  test('that leans a little forward is still over its toes, and far forward it is not', () => {
    expect(outsideBase(poseFixture({}, 3))).toBe(0);
    expect(outsideBase(poseFixture({}, 40))).toBeGreaterThan(0.1);
  });

  test('that lifts a leg and leaves its hips between the feet is beside the one foot', () => {
    expect(outsideBase(poseFixture({ thighR: { flex: 90 }, shinR: { flex: 90 } }))).toBeGreaterThan(0.03);
  });

  test('that lies on the back with a leg up is over the back and the other leg', () => {
    expect(outsideBase(poseFixture({ thighR: { flex: 90 } }, -90))).toBe(0);
  });
});
