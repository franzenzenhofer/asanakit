import { describe, expect, test } from 'vitest';
import { outlineOf } from './convex.js';
import { type Island, wholeIslands } from './remainder.js';
import { isSliver, isSmall, isSplinter, withoutScraps } from './scraps.js';

/** A picture of 1000 units for one stature: the smallest piece that stands alone has 120 square units and a rim of 1. */
const STATURE = 1000;

const island = (left: number, top: number, width: number, height: number): Island =>
  wholeIslands([outlineOf([[left, top], [left + width, top], [left + width, top + height], [left, top + height]])])[0] as Island;

describe('a piece that is too small', () => {
  test('a hand can stand alone, a finger cannot', () => {
    expect(isSmall([island(0, 0, 40, 40)], STATURE)).toBe(false);
    expect(isSmall([island(0, 0, 12, 12)], STATURE)).toBe(true);
  });

  test('a long splinter has the area of a hand and is still one', () => {
    expect(isSplinter(island(0, 0, 400, 1.5), STATURE)).toBe(true);
    expect(isSplinter(island(0, 0, 400, 4), STATURE)).toBe(false);
  });

  test('it stays where it hangs on the part it grows out of, and goes where it hangs on nothing', () => {
    const [arm, wrist, far] = [island(0, 0, 200, 40), island(190, 10, 20, 7), island(300, 10, 20, 7)] as const;
    const pieces = [{ island: arm, parents: [] }, { island: wrist, parents: [arm] }, { island: far, parents: [arm] }];
    expect(withoutScraps(pieces, STATURE)).toEqual(new Set([arm, wrist]));
  });

  test('two that hang together count as one', () => {
    const [shin, foot] = [island(0, 0, 14, 10), island(12, 0, 14, 10)] as const;
    expect(isSmall([shin], STATURE)).toBe(true);
    expect(withoutScraps([{ island: shin, parents: [] }, { island: foot, parents: [shin] }], STATURE).size).toBe(2);
  });
});

describe('a strip between two gaps', () => {
  /** A gap of 4 units: a knee looks out on the far side of an arm by two of them, and the leg is seen on the near side. */
  const GAP = 4;
  const [leg, knee, wide] = [island(0, 0, 60, 200), island(80, 0, 8, 60), island(80, 0, 20, 60)] as const;

  test('says nothing where more of its part is seen', () => {
    expect(isSliver(knee, [leg, knee], GAP)).toBe(true);
    expect(isSliver(wide, [leg, wide], GAP)).toBe(false);
    expect(isSliver(leg, [leg, knee], GAP)).toBe(false);
  });

  test('stays where it is all that is seen, unless it is narrower than the gap and short', () => {
    expect(isSliver(knee, [knee], GAP)).toBe(false);
    expect(isSliver(island(0, 0, 3, 60), [], GAP)).toBe(true);
    expect(isSliver(island(0, 0, 3, 300), [], GAP)).toBe(false);
  });
});
