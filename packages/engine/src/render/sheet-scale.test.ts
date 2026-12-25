import { describe, expect, test } from 'vitest';
import type { Bounds } from '../core/types.js';
import { commonScale, floorLine, standAt, type FigureRoom } from './sheet-scale.js';

const ROOM: FigureRoom = { width: 40, top: 10, bottom: 60 };

const box = (width: number, minY: number, maxY: number): Bounds => ({ minX: -width / 2, maxX: width / 2, minY, maxY });

const STANDING = box(0.6, -0.1, 1.1);
const LYING = box(1.6, -0.1, 0.3);
const HANDS_UP = box(0.6, -0.1, 1.5);

/** Both ends of a figure in its cell, from the top edge down. */
const span = (content: Bounds, floor: number, scale: number): [top: number, bottom: number] => [
  floor - content.maxY * scale,
  floor - content.minY * scale,
];

const floorsOf = (row: readonly Bounds[], scale: number): number[] => {
  const line = floorLine(row, ROOM, scale);
  return row.map((content) => standAt(line, content, ROOM, scale).floor);
};

describe('commonScale', () => {
  test('the widest figure decides when it is the first to reach the edge', () => {
    expect(commonScale([STANDING, LYING], ROOM)).toBeCloseTo(40 / 1.6);
  });

  test('the tallest figure decides when it is the first to reach the edge', () => {
    expect(commonScale([STANDING, HANDS_UP], ROOM)).toBeCloseTo(50 / 1.6);
  });
});

describe('the floor of a row', () => {
  test('neighbours stand on one line, and the row as a whole is in the middle of its room', () => {
    const [standing = 0, lying = 0] = floorsOf([STANDING, LYING], 25);
    expect(lying).toBe(standing);
    const [top, bottom] = span(STANDING, standing, 25);
    expect(top - ROOM.top).toBeCloseTo(ROOM.bottom - bottom);
  });

  test('a row of lying figures is in the middle as well, not at the bottom', () => {
    const [floor = 0] = floorsOf([LYING, LYING], 25);
    const [top, bottom] = span(LYING, floor, 25);
    expect(top - ROOM.top).toBeCloseTo(ROOM.bottom - bottom);
  });

  test('a figure that reaches far below the floor leaves the line only as far as it must', () => {
    const fromAbove = box(1, -1, 1);
    const floors = floorsOf([HANDS_UP, fromAbove], 25);
    [HANDS_UP, fromAbove].forEach((content, i) => {
      const [top, bottom] = span(content, floors[i] ?? 0, 25);
      expect(top).toBeGreaterThanOrEqual(ROOM.top - 1e-9);
      expect(bottom).toBeLessThanOrEqual(ROOM.bottom + 1e-9);
    });
  });
});
