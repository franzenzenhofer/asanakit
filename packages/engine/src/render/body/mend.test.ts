import { describe, expect, test } from 'vitest';
import type { Vec2 } from '../../core/vec2.js';
import { outlineOf } from './convex.js';
import { mended } from './mend.js';
import type { BodyPart } from './part.js';
import type { PartLines, Strand } from './strand.js';
import type { Scene } from './visibility.js';

/** Something wide behind everything, so that no line is at the edge of the body. */
const SHEET: BodyPart = {
  id: 'torso', side: 'right', joint: null,
  pieces: [{ ...outlineOf([[-500, -500], [500, -500], [500, 500], [-500, 500]]), depths: [0, 0, 0, 0], rounds: [], passageAt: () => null }],
};
const SCENE: Scene = { parts: [SHEET], precedence: () => 0, unit: 1000, line: 10 };
const strand = (...points: Vec2[]): Strand => ({ points, creases: points.slice(1).map(() => false) });
const pointsOf = (lines: readonly PartLines[]): (readonly Vec2[])[] => lines.flatMap(({ strands }) => strands.map(({ points }) => points));
const LONG = strand([0, 0], [100, 0]);

describe('a gap between two lines', () => {
  test('is bridged where both go on into it', () => {
    const lines = mended([{ part: 'shinR', strands: [LONG] }, { part: 'thighR', strands: [strand([120, 0], [220, 0])] }], SCENE);
    expect(pointsOf(lines)[0]).toEqual([[0, 0], [100, 0], [120, 0]]);
  });

  test('stays where it is wide, or where the other line goes another way', () => {
    for (const other of [strand([140, 0], [220, 0]), strand([120, 0], [120, 100])]) {
      const lines = [{ part: 'shinR', strands: [LONG] }, { part: 'thighR', strands: [other] }] as const;
      expect(mended(lines, SCENE)).toEqual(lines);
    }
  });
});

describe('a short line beside a long one', () => {
  const withShort = (short: Strand): number => pointsOf(mended([{ part: 'shinR', strands: [LONG] }, { part: 'footR', strands: [short] }], SCENE)).length;

  test('goes away', () => {
    expect(withShort(strand([40, 12], [60, 12]))).toBe(1);
  });

  test('stays at the edge of the body, as that of a hand that looks out behind the trunk', () => {
    const lines = [{ part: 'shinR', strands: [LONG] }, { part: 'handR', strands: [strand([40, 12], [60, 12])] }] as const;
    expect(pointsOf(mended(lines, { ...SCENE, parts: [] }))).toHaveLength(2);
  });

  test('stays where it leads away from it, or is long itself', () => {
    expect(withShort(strand([50, 5], [50, 30]))).toBe(2);
    expect(withShort(strand([20, 12], [80, 12]))).toBe(2);
  });

  test('goes away where it only lies between the middles of two others', () => {
    const lines = mended([
      { part: 'forearmR', strands: [LONG, strand([0, 15], [100, 15])] },
      { part: 'thighR', strands: [strand([50, 0], [55, 15])] },
    ], SCENE);
    expect(pointsOf(lines)).toHaveLength(2);
  });

  test('stays where two others go on into it', () => {
    const lines = mended([
      { part: 'forearmR', strands: [LONG, strand([0, 15], [100, 15])] },
      { part: 'handR', strands: [strand([100, 0], [105, 7], [100, 15])] },
    ], SCENE);
    expect(pointsOf(lines)).toHaveLength(3);
  });
});

test('a stub that goes off from a line and ends nowhere goes away, and a longer line stays', () => {
  const withSide = (length: number): number =>
    pointsOf(mended([{ part: 'thighR', strands: [LONG] }, { part: 'torso', strands: [strand([50, 0], [50, length])] }], SCENE)).length;
  expect([withSide(12), withSide(30)]).toEqual([1, 2]);
});

test('the last bit of an arm before it goes behind the head stays, and what only lies beside the head goes', () => {
  const head = strand([113, -40], [113, 40], [200, 0], [113, -40]);
  const withEnd = (from: Vec2, to: Vec2, heads: readonly Strand[]): number =>
    pointsOf(mended([{ part: 'upperArmR', strands: [LONG] }, { part: 'handR', strands: [strand(from, to)] }], { ...SCENE, parts: [] }, heads)).length;
  expect(withEnd([100, 0], [112, 0], [head])).toBe(2);
  expect(withEnd([100, 0], [112, 0], [])).toBe(1);
  expect(withEnd([104, 2], [104, 15], [head])).toBe(1);
});
