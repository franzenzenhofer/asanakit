import { expect, test } from 'vitest';
import type { Vec2 } from '../../core/vec2.js';
import { areNear, boxOf, inRings } from './cover.js';

const square = (from: number, to: number): Vec2[] => [[from, from], [to, from], [to, to], [from, to]];

test('a place is under a ring if it is inside it or nearer to it than the gap', () => {
  expect(inRings([5, 5], [square(0, 10)], 1)).toBe(true);
  expect(inRings([10.5, 5], [square(0, 10)], 1)).toBe(true);
  expect(inRings([12, 5], [square(0, 10)], 1)).toBe(false);
  expect(inRings([5, 5], [], 1)).toBe(false);
});

test('a ring in a ring is a hole, in which nothing is covered but the gap along its edge', () => {
  expect(inRings([10, 10], [square(0, 20), square(5, 15)], 1)).toBe(false);
  expect(inRings([5.5, 10], [square(0, 20), square(5, 15)], 1)).toBe(true);
});

test('only what has a box within the gap can cover something', () => {
  const box = boxOf(square(0, 10));
  expect(box).toEqual({ least: [0, 0], most: [10, 10] });
  expect([5, 10.5, 12].map((from) => areNear(box, boxOf(square(from, 20)), 1))).toEqual([true, true, false]);
});
