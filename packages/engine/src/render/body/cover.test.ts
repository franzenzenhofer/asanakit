import { expect, test } from 'vitest';
import type { Vec2 } from '../../core/vec2.js';
import { inRings } from './cover.js';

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
