import { describe, expect, test } from 'vitest';
import type { Vec2 } from '../../core/vec2.js';
import { type Corners, outlineOf } from './convex.js';
import { type Cover, overlap, remainderOf, wholeIslands } from './remainder.js';

const box = (left: number, top: number, right: number, bottom: number): Corners =>
  [[left, top], [right, top], [right, bottom], [left, bottom]];

const GAP = 2;
const BAND = 3;

/** What a front part from here to there covers, and what is too narrow to be drawn beside it. */
const coverOf = (left: number, top: number, right: number, bottom: number): Cover => {
  const grown = (margin: number): Corners => box(left - margin, top - margin, right + margin, bottom + margin);
  const narrow = outlineOf(grown(GAP));
  return { narrow, wide: outlineOf(grown(GAP + BAND)), band: BAND, hiding: narrow };
};

const isFilled = (outlines: readonly Corners[], [x, y]: Vec2): boolean =>
  outlines.reduce((sum, corners) => sum + corners.reduce((turns, a, i) => {
    const b = corners[(i + 1) % corners.length] as Vec2;
    if (a[1] <= y === b[1] <= y || a[0] + ((y - a[1]) / (b[1] - a[1])) * (b[0] - a[0]) <= x) return turns;
    return turns + (b[1] > a[1] ? 1 : -1);
  }, 0), 0) !== 0;

/** A limb from the left to the right, 20 thick. */
const LIMB = outlineOf(box(0, 40, 100, 60));
const leftBy = (...covers: readonly Cover[]): Corners[] | null => remainderOf([LIMB], covers)?.flatMap(({ outlines }) => outlines) ?? null;

describe('what is left of a part behind', () => {
  test('one that only comes near hides nothing, so the part stays as it is', () => {
    expect(leftBy(coverOf(20, 64, 80, 90))).toBeNull();
  });

  test('where a front part crosses it, both ends are drawn right up to the gap', () => {
    const left = leftBy(coverOf(40, 0, 60, 100)) as Corners[];
    for (const x of [1, 37.5, 62.5, 99]) expect(isFilled(left, [x, 50]), `${x}`).toBe(true);
    for (const x of [38.5, 50, 61.5]) expect(isFilled(left, [x, 50]), `${x}`).toBe(false);
  });

  test('a rim along the front part is not drawn, and what goes on past its end is', () => {
    const left = leftBy(coverOf(-10, 44, 60, 70)) as Corners[];
    // From 40 to 42 the limb looks out by less than the band.
    for (const x of [5, 30, 55]) expect(isFilled(left, [x, 41]), `${x}`).toBe(false);
    for (const x of [70, 95]) expect(isFilled(left, [x, 41]), `${x}`).toBe(true);
  });

  test('a strip wider than that is drawn over its whole width', () => {
    const left = leftBy(coverOf(-10, 49, 110, 70)) as Corners[];
    for (const y of [40.5, 43, 46.5]) expect(isFilled(left, [50, y]), `${y}`).toBe(true);
    expect(isFilled(left, [50, 47.5])).toBe(false);
  });

  test('a part of which only rims would be left is not drawn at all', () => {
    expect(leftBy(coverOf(-10, 44, 110, 56))).toEqual([]);
  });

  test('a crumb between two front parts is not drawn', () => {
    const left = leftBy(coverOf(20, 0, 45, 100), coverOf(51, 0, 80, 100)) as Corners[];
    expect(isFilled(left, [48, 50])).toBe(false);
    for (const x of [10, 90]) expect(isFilled(left, [x, 50]), `${x}`).toBe(true);
  });

  test('a front part that lies inside it makes a hole that is no wider than the gap', () => {
    const left = leftBy(coverOf(40, 49, 60, 51)) as Corners[];
    expect(isFilled(left, [50, 50])).toBe(false);
    for (const y of [44, 46, 54, 56]) expect(isFilled(left, [50, y]), `${y}`).toBe(true);
  });
});

describe('the islands of it', () => {
  test('a limb cut in two is two islands, each with its area and the length of its shore', () => {
    const islands = remainderOf([LIMB], [coverOf(40, 0, 60, 100)]) ?? [];
    // Up to the wide cover.
    expect(islands.map(({ area, length }) => [area, length])).toEqual([[35 * 20, 110], [35 * 20, 110]]);
  });

  test('pieces that overlap are one island', () => {
    expect(wholeIslands([LIMB, outlineOf(box(90, 30, 120, 70))])).toHaveLength(1);
    expect(wholeIslands([LIMB, outlineOf(box(110, 30, 120, 70))])).toHaveLength(2);
  });

  test('two of them overlap where a corner of one lies in the other', () => {
    expect(overlap(LIMB, outlineOf(box(90, 50, 120, 70)))).toBe(true);
    expect(overlap(LIMB, outlineOf(box(101, 50, 120, 70)))).toBe(false);
  });
});
