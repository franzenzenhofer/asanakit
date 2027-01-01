import { describe, expect, test } from 'vitest';
import type { Vec2 } from '../../core/vec2.js';
import { type Corners, type Outline, outlineOf } from './convex.js';
import { hullOutlines } from './hull.js';
import { contoursOf } from './region.js';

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

const isInAny = (shapes: readonly Outline[], at: Vec2): boolean => shapes.some(({ corners }) => winding([corners], at) !== 0);

/** The places where the lines do not wind once round what is to be left and not at all round everything else. */
const wrongPlaces = (pieces: readonly Outline[], holes: readonly Outline[]): Vec2[] => {
  const lines = contoursOf(pieces, holes).map(({ corners }) => corners);
  return PLACES.filter((at) => winding(lines, at) !== (isInAny(pieces, at) && !isInAny(holes, at) ? 1 : 0));
};

describe('the lines round what is left of some shapes', () => {
  const WHOLE = outlineOf(square(20, 20, 80));
  const TWO = [square(20, 20, 50), square(55, 35, 45.3)].map(outlineOf);

  test.each([
    ['one inside it', [square(40, 40, 20)]],
    ['one across its edge', [square(10, 50, 30)]],
    ['a round one', [disc(60, 60, 25)]],
    ['three that lie over each other', [disc(50, 50, 20), disc(65, 50, 20), square(45, 45, 40)]],
    ['one inside another', [square(40, 40, 30.3), square(45, 45, 10)]],
    ['one that cuts it in two', [square(50, 10, 15), square(50.1, 22, 15.2), square(49.9, 34, 90)]],
  ])('%s: they wind once round all that is left, of one shape and of two', (_, holes) => {
    expect(wrongPlaces([WHOLE], holes.map(outlineOf))).toEqual([]);
    expect(wrongPlaces(TWO, holes.map(outlineOf))).toEqual([]);
  });

  test('shapes that overlap are one island, and a hole in it is a line of its own with an area below zero', () => {
    expect(contoursOf(TWO, [])).toHaveLength(1);
    const lines = contoursOf([WHOLE], [outlineOf(square(40, 40, 20))]);
    expect(lines.map(({ area }) => area).sort((a, b) => a - b)).toEqual([-400, 6400]);
  });

  test('a side that runs along a hole says along which one and how far', () => {
    const [line] = contoursOf([WHOLE], [outlineOf(square(110, 20, 5)), outlineOf(square(60, 0, 120))]);
    expect(line?.sides).toEqual([{ hole: 1, edge: 3, span: [20 / 120, 100 / 120] }]);
  });

  test('a hole beside it changes nothing, and one round it leaves nothing', () => {
    expect(contoursOf([WHOLE], [outlineOf(square(110, 20, 5))])).toEqual(contoursOf([WHOLE], []));
    expect(contoursOf([WHOLE], [outlineOf(square(0, 0, 120))])).toEqual([]);
  });
});
