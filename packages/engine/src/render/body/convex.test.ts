import { describe, expect, test } from 'vitest';
import type { Vec2 } from '../../core/vec2.js';
import { type Corners, isIn, type Outline, outlineOf, without } from './convex.js';
import { hullOutlines } from './hull.js';

const square = (x: number, y: number, size: number): Corners => [[x, y], [x + size, y], [x + size, y + size], [x, y + size]];
const disc = (x: number, y: number, radius: number): Corners =>
  hullOutlines([{ centre: [x, y], halfAxes: [[radius, 0], [0, radius], [0, 0]] }], [0])[0] as Vec2[];

/** How often the outlines wind round a point: SVG fills where this is not 0. */
const winding = (outlines: readonly Corners[], [x, y]: Vec2): number =>
  outlines.flatMap((corners) => corners.map((a, i) => [a, corners[(i + 1) % corners.length] as Vec2] as const)).reduce((sum, [a, b]) => {
    if (a[1] <= y === b[1] <= y) return sum;
    return a[0] + ((y - a[1]) / (b[1] - a[1])) * (b[0] - a[0]) > x ? sum + (b[1] > a[1] ? 1 : -1) : sum;
  }, 0);

const PLACES: readonly Vec2[] = Array.from({ length: 60 * 60 }, (_, i): Vec2 => [(i % 60) * 2 + 0.37, Math.floor(i / 60) * 2 + 0.41]);

/** The places where the winding is not 1 on what is to be left and 0 everywhere else. */
const wrongPlaces = (whole: Outline, holes: readonly Outline[]): Vec2[] => {
  const left = without(whole, holes);
  return PLACES.filter((at) => {
    const isLeft = winding([whole.corners], at) !== 0 && holes.every(({ corners }) => winding([corners], at) === 0);
    return Math.abs(winding(left, at)) !== (isLeft ? 1 : 0);
  });
};

describe('taking shapes out of a shape', () => {
  const WHOLE = outlineOf(square(20, 20, 80));

  test.each([
    ['one inside it', [square(40, 40, 20)]],
    ['one across its edge', [square(10, 50, 30)]],
    ['a round one', [disc(60, 60, 25)]],
    ['three that lie over each other', [disc(50, 50, 20), disc(65, 50, 20), square(45, 45, 40)]],
    ['one inside another', [square(40, 40, 30), square(45, 45, 10)]],
  ])('%s: nothing is filled there, and all the rest is, once', (_, holes) => {
    expect(wrongPlaces(WHOLE, holes.map(outlineOf))).toEqual([]);
  });

  test('holes in other holes add nothing to the path', () => {
    const inside = [square(45, 45, 10), square(42, 42, 25), square(40, 40, 30), square(40, 40, 30)].map(outlineOf);
    expect(without(WHOLE, inside)).toHaveLength(2);
  });

  test('a shape lies in itself and in a larger one, not in one it crosses', () => {
    expect(isIn(WHOLE, WHOLE)).toBe(true);
    expect(isIn(outlineOf(disc(60, 60, 25)), WHOLE)).toBe(true);
    expect(isIn(outlineOf(square(90, 40, 20)), WHOLE)).toBe(false);
  });

  test('one beside it changes nothing', () => {
    expect(without(WHOLE, [outlineOf(square(110, 20, 5))])).toEqual([WHOLE.corners]);
  });

  test('one round it leaves nothing', () => {
    expect(without(WHOLE, [outlineOf(square(0, 0, 120))])).toEqual([]);
  });
});
