import { describe, expect, test } from 'vitest';
import type { Gap } from './gaps.js';
import { drawnLine } from './hand.js';
import { ruledPieces } from './lifted-mark.js';

const pointsOf = (d: string): string[] => d.match(/-?[\d.]+,-?[\d.]+/g) ?? [];
const across = (points: readonly string[]): number[] => points.map((point) => Number(point.split(',')[0]));

describe('a pen mark with a gap', () => {
  const INK = { hand: 1, width: 8 };
  const GAP: Gap = [60, 90];
  const whole = pointsOf(drawnLine([0, 0], [200, 0], INK));
  const pieces = drawnLine([0, 0], [200, 0], INK, [GAP]).split(/(?=M)/).map(pointsOf);

  test('is two pieces, and each new end reaches over its end of the gap by no more than its round tip', () => {
    expect(pieces).toHaveLength(2);
    const [first, second] = pieces.map(across) as [number[], number[]];
    for (const tip of [Math.max(...first) - 60, 90 - Math.min(...second)]) {
      expect(tip).toBeGreaterThan(1);
      expect(tip).toBeLessThan(INK.width / 2);
    }
  });

  test('keeps the wobble and the weight of the whole line: outside the gap every point is a point of it', () => {
    const kept = pieces.flat().filter((point) => whole.includes(point));
    const outside = whole.filter((point) => across([point]).every((x) => x < 60 || x > 90));
    expect(outside.length).toBeGreaterThan(20);
    expect(new Set(kept)).toEqual(new Set(outside));
  });
});

describe('a ruled line with gaps', () => {
  test('ends at the bare numbers, and keeps its own ends exactly', () => {
    expect(ruledPieces([0, 0], [100, 0], [[20, 30], [60, 70]])).toEqual([[[0, 0], [20, 0]], [[30, 0], [60, 0]], [[70, 0], [100, 0]]]);
  });

  test('a gap over the end leaves one piece', () => {
    expect(ruledPieces([0, 0], [100, 0], [[80, 100]])).toEqual([[[0, 0], [80, 0]]]);
    expect(ruledPieces([0, 0], [100, 0], [[0, 20]])).toEqual([[[20, 0], [100, 0]]]);
  });
});
