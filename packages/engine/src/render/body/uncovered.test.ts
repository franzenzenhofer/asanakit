import { expect, test } from 'vitest';
import type { Vec2 } from '../../core/vec2.js';
import { outlineOf } from './convex.js';
import { rimsBeside, type Sizes } from './uncovered.js';

/** A box as the outlines go round: clockwise in the picture. */
const box = (left: number, top: number, right: number, bottom: number): Vec2[] => [[left, top], [right, top], [right, bottom], [left, bottom]];
const SIZES: Sizes = [box(2, 2, 98, 18), box(0, 0, 100, 20), box(-5, -5, 105, 25)];
const LENGTHS = { least: 10, more: 4 };

test('a part that looks out beside a shape by a hair has a rim there, a little longer than where it does', () => {
  const rims = rimsBeside(SIZES, [outlineOf(box(30, -2, 60, 10))], LENGTHS);
  const places = rims.flatMap(({ corners }) => corners);
  expect(Math.max(...places.map(([, y]) => y))).toBeLessThanOrEqual(2);
  expect(Math.min(...places.map(([x]) => x))).toBeLessThan(30);
  expect(Math.max(...places.map(([x]) => x))).toBeGreaterThan(60);
});

test('a part that reaches out farther needs none, and neither does one that only crosses the shape', () => {
  expect(rimsBeside(SIZES, [outlineOf(box(30, -50, 60, 10))], LENGTHS)).toEqual([]);
  expect(rimsBeside(SIZES, [outlineOf([[40, -50], [60, -50], [65, 50], [45, 50]])], LENGTHS)).toEqual([]);
});
