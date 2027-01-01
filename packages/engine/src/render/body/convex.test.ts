import { describe, expect, test } from 'vitest';
import type { Vec2 } from '../../core/vec2.js';
import { areApart, type Corners, isIn, outlineOf, sharedBy } from './convex.js';
import { hullOutlines } from './hull.js';

const square = (x: number, y: number, size: number): Corners => [[x, y], [x + size, y], [x + size, y + size], [x, y + size]];
const disc = (x: number, y: number, radius: number): Corners =>
  hullOutlines([{ centre: [x, y], halfAxes: [[radius, 0], [0, radius], [0, 0]] }], [0])[0] as Vec2[];

describe('two convex shapes', () => {
  const WHOLE = outlineOf(square(20, 20, 80));

  test('one lies in itself and in a larger one, not in one it crosses', () => {
    expect(isIn(WHOLE, WHOLE)).toBe(true);
    expect(isIn(outlineOf(disc(60, 60, 25)), WHOLE)).toBe(true);
    expect(isIn(outlineOf(square(90, 40, 20)), WHOLE)).toBe(false);
  });

  test('they share what lies in both', () => {
    expect(sharedBy(WHOLE, outlineOf(square(90, 90, 40)))?.box).toEqual({ minX: 90, maxX: 100, minY: 90, maxY: 100 });
    expect(sharedBy(WHOLE, outlineOf(square(0, 0, 200)))).toBe(WHOLE);
    expect(sharedBy(WHOLE, outlineOf(square(110, 20, 5)))).toBeNull();
  });

  test('those that only touch are apart', () => {
    expect(areApart(WHOLE.box, outlineOf(square(100, 20, 5)).box)).toBe(true);
    expect(areApart(WHOLE.box, outlineOf(square(99, 20, 5)).box)).toBe(false);
  });
});
