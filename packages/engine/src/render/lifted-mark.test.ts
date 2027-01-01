import { describe, expect, test } from 'vitest';
import type { Gap } from './gaps.js';
import { drawnLine } from './hand.js';
import { ruledPieces } from './lifted-mark.js';

const pointsOf = (d: string): string[] => d.match(/-?[\d.]+,-?[\d.]+/g) ?? [];
const across = (points: readonly string[]): number[] => points.map((point) => Number(point.split(',')[0]));

describe('a pen mark with a gap', () => {
  const INK = { hand: 1, width: 8 };
  const whole = pointsOf(drawnLine([0, 0], [200, 0], INK));
  const piecesWith = (gap: Gap): string[][] => drawnLine([0, 0], [200, 0], INK, [gap]).split(/(?=M)/).map(pointsOf);

  test('is two pieces that end at the gap', () => {
    const pieces = piecesWith([60, 90, [0, 0]]);
    expect(pieces).toHaveLength(2);
    const [first, second] = pieces.map(across) as [number[], number[]];
    expect([Math.max(...first), Math.min(...second)]).toEqual([60, 90]);
  });

  test('its new ends lean as the line in front does', () => {
    const [first = [], second = []] = piecesWith([60, 90, [0.5, -0.5]]).map((piece) => piece.filter((point) => !whole.includes(point)).map((point) => point.split(',').map(Number)));
    expect(first).toHaveLength(2);
    for (const [x = 0, y = 0] of first) expect(x).toBeCloseTo(60 + 0.5 * y, 2);
    for (const [x = 0, y = 0] of second) expect(x).toBeCloseTo(90 - 0.5 * y, 2);
  });

  test('keeps the wobble and the weight of the whole line: outside the gap every point is a point of it', () => {
    const kept = piecesWith([60, 90, [0, 0]]).flat().filter((point) => whole.includes(point));
    const outside = whole.filter((point) => across([point]).every((x) => x <= 60 || x >= 90));
    expect(outside.length).toBeGreaterThan(20);
    expect(new Set(kept)).toEqual(new Set(outside));
  });
});

describe('a ruled line with gaps', () => {
  const gap = (from: number, to: number): Gap => [from, to, [0, 0]];

  test('ends at the bare numbers, and keeps its own ends exactly', () => {
    expect(ruledPieces([0, 0], [100, 0], [gap(20, 30), gap(60, 70)])).toEqual([[[0, 0], [20, 0]], [[30, 0], [60, 0]], [[70, 0], [100, 0]]]);
  });

  test('a gap over the end leaves one piece', () => {
    expect(ruledPieces([0, 0], [100, 0], [gap(80, 100)])).toEqual([[[0, 0], [80, 0]]]);
    expect(ruledPieces([0, 0], [100, 0], [gap(0, 20)])).toEqual([[[20, 0], [100, 0]]]);
  });
});
