import { describe, expect, it } from 'vitest';
import { dropAt, scrollSpeed, type Span } from './reorder.js';

/** Two sections of a list, 40 high at their heading, with rows of 100. */
const rows = (top: number, count: number): Span[] => Array.from({ length: count }, (_, at) => ({ top: top + at * 100, bottom: top + (at + 1) * 100 }));
const FIRST = { top: 0, rows: rows(40, 2) };
const EMPTY = { top: 240, rows: [] };
const LAST = { top: 320, rows: rows(360, 1) };
const LIST = [FIRST, EMPTY, LAST];

describe('where a row is dropped', () => {
  it.each([
    ['above the list', -50, { list: 0, index: 0 }],
    ['on the heading', 10, { list: 0, index: 0 }],
    ['on the upper half of a row', 80, { list: 0, index: 0 }],
    ['on its lower half', 100, { list: 0, index: 1 }],
    ['after the last row', 235, { list: 0, index: 2 }],
    ['in a list without rows', 270, { list: 1, index: 0 }],
    ['on the heading of the next one', 330, { list: 2, index: 0 }],
    ['below everything', 900, { list: 2, index: 1 }],
  ])('%s', (_, y, place) => expect(dropAt(LIST, y)).toEqual(place));

  it('is nowhere when there is no list', () => expect(dropAt([], 10)).toBeUndefined());
});

describe('the list under the finger', () => {
  const area = { top: 100, bottom: 700 };

  it('is still while the finger is away from its edges', () => {
    for (const y of [164, 400, 636]) expect(scrollSpeed(y, area)).toBe(0);
  });

  it('goes faster the nearer the finger comes to the edge, and no faster beyond it', () => {
    expect(scrollSpeed(668, area)).toBeCloseTo(0.4);
    expect(scrollSpeed(700, area)).toBeCloseTo(0.8);
    expect(scrollSpeed(900, area)).toBeCloseTo(0.8);
    expect(scrollSpeed(132, area)).toBeCloseTo(-0.4);
    expect(scrollSpeed(0, area)).toBeCloseTo(-0.8);
  });
});
