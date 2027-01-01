import { describe, expect, test } from 'vitest';
import type { Vec2 } from '../../core/vec2.js';
import { outlineOf } from './convex.js';
import { withoutLooseEnds } from './loose-ends.js';
import type { BodyPart, PartId } from './part.js';
import type { PartLines, Strand } from './strand.js';
import type { Scene } from './visibility.js';

/** Something wide behind everything, so that no line is at the edge of the body. */
const SHEET: BodyPart = {
  id: 'torso', side: 'right', joint: null,
  pieces: [{ ...outlineOf([[-500, -500], [500, -500], [500, 500], [-500, 500]]), depths: [0, 0, 0, 0], rounds: [], passageAt: () => null }],
};
const SCENE: Scene = { parts: [SHEET], precedence: () => 0, unit: 1000, line: 10 };
const strand = (...points: Vec2[]): Strand => ({ points, creases: points.slice(1).map(() => false) });
const reversed = ({ points, creases }: Strand): Strand => ({ points: [...points].reverse(), creases });
const linesOf = (part: PartId, ...strands: Strand[]): PartLines => ({ part, strands });
const tidy = (lines: readonly PartLines[], scene = SCENE): (readonly Vec2[])[] =>
  withoutLooseEnds(lines, [], scene).flatMap(({ strands }) => strands.map(({ points }) => points));
const lengthIn = (points: readonly Vec2[] = []): number =>
  points.slice(1).reduce((sum, [x, y], i) => sum + Math.hypot(x - (points[i] as Vec2)[0], y - (points[i] as Vec2)[1]), 0);

/** The shin that everything else ends at, and a thigh that goes off from it, straight or with half a circle at its free end. */
const SHIN = linesOf('shinR', strand([0, -200], [0, 200]));
const STRAIGHT = strand([0, 0], [120, 0]);
const ARC = Array.from({ length: 9 }, (_, i): Vec2 => [120 + 20 * Math.sin((i * Math.PI) / 8), 20 - 20 * Math.cos((i * Math.PI) / 8)]);
const HOOKED = strand([0, 0], ...ARC);

describe('a hook at a free end', () => {
  test.each([['forwards', HOOKED], ['backwards', reversed(HOOKED)]])('goes away, drawn %s', (_, line) => {
    const [, left] = tidy([SHIN, linesOf('thighR', line)]);
    expect(lengthIn(left)).toBeLessThan(130);
    expect(lengthIn(left)).toBeGreaterThan(90);
  });

  test('stays at the edge of the body, where it is the round end of a part', () => {
    const [, left] = tidy([SHIN, linesOf('thighR', HOOKED)], { ...SCENE, parts: [] });
    expect(lengthIn(left)).toBeGreaterThan(lengthIn(HOOKED.points) - 1.5 * SCENE.line);
  });

  test('stays where it ends at another line', () => {
    const across = linesOf('forearmR', strand([118, 40], [118, 240]));
    expect(tidy([SHIN, linesOf('thighR', HOOKED), across])[1]).toEqual(HOOKED.points);
  });

  test('stays at a hand, which is made of such turns', () => {
    expect(tidy([SHIN, linesOf('handR', HOOKED)])[1]).toEqual(HOOKED.points);
  });

  test('is cut off up to the corner behind it, and no farther', () => {
    const [, left = []] = tidy([SHIN, linesOf('thighR', strand([0, 100], [80, 100], [80, 0], [60, -20], [40, -20]))]);
    expect(left.slice(0, 1)).toEqual([[0, 100]]);
    expect(lengthIn(left)).toBeGreaterThan(160);
  });
});

describe('a straight line', () => {
  test('with one free end is a fold and stays', () => {
    expect(tidy([SHIN, linesOf('thighR', STRAIGHT)])[1]).toEqual(STRAIGHT.points);
  });

  test('with one free end is a stub if it is short', () => {
    expect(tidy([SHIN, linesOf('thighR', strand([0, 0], [40, 0]))])).toHaveLength(1);
  });

  test('with two free ends is a dash', () => {
    expect(tidy([SHIN, linesOf('thighR', strand([30, 0], [150, 0]))])).toHaveLength(1);
  });

  test('with two free ends stays as the side of an upper arm, and at the trunk between two arms', () => {
    for (const part of ['upperArmR', 'torso'] as const) expect(tidy([SHIN, linesOf(part, strand([30, 0], [150, 0]))]), part).toHaveLength(2);
  });

  test('stays where a hand or a foot ends at it', () => {
    const foot = linesOf('footR', strand([40, 0], [40, 60], [0, 60]));
    expect(tidy([SHIN, linesOf('thighR', strand([0, 0], [40, 0])), foot])).toHaveLength(3);
  });
});

test('a dot that joins nothing goes away', () => {
  expect(tidy([SHIN, linesOf('thighR', strand([2, 0], [12, 0]))])).toHaveLength(1);
});
