import { expect, test } from 'vitest';
import { dist, fromPolar, len, type Vec2 } from '../../core/vec2.js';
import { halfwayOvals } from './finer.js';
import type { Oval } from './hull.js';

/** Sections of a back that is bent along a circle of 100 units, 10 degrees from each other, as in a deep backbend. */
const BENT: readonly Oval[] = Array.from({ length: 8 }, (_, i) => ({ centre: fromPolar(i * 10, 100), halfAxes: [fromPolar(i * 10, 20), fromPolar(i * 10 + 90, 6), [0, 0]] }));

test('between every two sections lies one on the curve, and a straight piece would miss it by far more', () => {
  const halfway = halfwayOvals(BENT);
  expect(halfway).toHaveLength(7);
  halfway.slice(1, -1).forEach(({ centre, halfAxes }, i) => {
    expect(dist(centre, fromPolar(15 + 10 * i, 100))).toBeLessThan(0.01);
    expect(dist(halfAxes[0], fromPolar(15 + 10 * i, 20))).toBeLessThan(0.01);
  });
  const straight = ((BENT[1] as Oval).centre[0] + (BENT[2] as Oval).centre[0]) / 2;
  expect(Math.abs(straight - fromPolar(15, 100)[0])).toBeGreaterThan(0.3);
  // At an end the curve has one neighbour only.
  expect(Math.abs(len((halfway[0] as Oval).centre) - 100)).toBeLessThan(0.3);
});

test('a straight trunk stays straight', () => {
  const upright: readonly Oval[] = [0, 10, 20, 30].map((y) => ({ centre: [0, y] as Vec2, halfAxes: [[5, 0], [0, 2], [0, 0]] }));
  expect(halfwayOvals(upright).map(({ centre }) => centre)).toEqual([[0, 5], [0, 15], [0, 25]]);
});
