import { describe, expect, test } from 'vitest';
import { outlineOf } from './convex.js';
import { type Island, wholeIslands } from './remainder.js';
import { isSmall, isSplinter, withoutScraps } from './scraps.js';

/** A picture of 1000 units for one stature: the smallest piece that stands alone has 300 square units and a rim of 4. */
const STATURE = 1000;

const island = (left: number, top: number, width: number, height: number): Island =>
  wholeIslands([outlineOf([[left, top], [left + width, top], [left + width, top + height], [left, top + height]])])[0] as Island;

describe('a piece that is too small', () => {
  test('a hand can stand alone, a finger cannot', () => {
    expect(isSmall([island(0, 0, 40, 40)], STATURE)).toBe(false);
    expect(isSmall([island(0, 0, 20, 14)], STATURE)).toBe(true);
  });

  test('a long splinter has the area of a hand and is still one', () => {
    expect(isSplinter(island(0, 0, 400, 7), STATURE)).toBe(true);
    expect(isSplinter(island(0, 0, 400, 12), STATURE)).toBe(false);
  });

  test('it stays where it hangs on the part it grows out of, and goes where it hangs on nothing', () => {
    const [arm, wrist, far] = [island(0, 0, 200, 40), island(190, 10, 20, 15), island(300, 10, 20, 15)] as const;
    const pieces = [{ island: arm, parents: [], isTip: false }, { island: wrist, parents: [arm], isTip: false }, { island: far, parents: [arm], isTip: false }];
    expect(withoutScraps(pieces, STATURE)).toEqual(new Set([arm, wrist]));
  });

  test('two that hang together count as one', () => {
    const [shin, foot] = [island(0, 0, 30, 20), island(25, 0, 30, 20)] as const;
    expect(isSmall([shin], STATURE)).toBe(true);
    expect(withoutScraps([{ island: shin, parents: [], isTip: false }, { island: foot, parents: [shin], isTip: true }], STATURE).size).toBe(2);
  });
});
