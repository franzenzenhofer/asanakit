import { expect, test } from 'vitest';
import type { Vec2 } from '../../core/vec2.js';
import { smoothPath } from './smooth-path.js';

test('a small turn is a step along a curve, and a large one stays a corner', () => {
  expect(smoothPath([[0, 0], [10, 0], [20, 3]])).toBe('M0,0Q10,0,15,1.5L20,3');
  expect(smoothPath([[0, 0], [10, 0], [10, 10]])).toBe('M0,0L10,0L10,5L10,10');
});

test('a line that comes back to its beginning is closed and has no end', () => {
  const ring: Vec2[] = Array.from({ length: 12 }, (_, i) => [50 * Math.cos((i * Math.PI) / 6), 50 * Math.sin((i * Math.PI) / 6)]);
  expect(smoothPath([...ring, ring[0] as Vec2])).toMatch(/^M[^MZ]+Z$/);
});

test('places that are the same are one, and one place is no line', () => {
  expect(smoothPath([[0, 0], [0, 0.001], [10, 0], [10, 0]])).toBe('M0,0L10,0');
  expect(smoothPath([[5, 5], [5, 5.001]])).toBe('');
  expect(smoothPath([])).toBe('');
});
