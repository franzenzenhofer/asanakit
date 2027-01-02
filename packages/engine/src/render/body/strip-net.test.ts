import { expect, test } from 'vitest';
import type { Vec3 } from '../../core/vec3.js';
import { completePose } from '../../format/index.js';
import { solvePose } from '../../solve.js';
import { stripsFor } from './muscle-regions.js';
import { doCross, roundedAtGaps, type Sight, skinsOf, withoutCrossingsUpTo } from './strip-net.js';

const row = (y: number): Vec3[] => [[-1, y, 0], [0, y, 0], [1, y, 0]];
const widths = (net: ReturnType<typeof roundedAtGaps>): (number | null)[] => net.map((each) => (each === null ? null : Number(((each.at(-1)?.[0] ?? 0) - (each[0]?.[0] ?? 0)).toFixed(6))));

test('a muscle that comes round the edge of the body in the middle of its way begins round', () => {
  expect(widths(roundedAtGaps([null, null, row(2), row(3), row(4), row(5), row(6)]))).toEqual([null, null, 0.7, 1.4, 1.8, 2, 2]);
  expect(widths(roundedAtGaps([row(0), row(1), row(2), row(3), null]))).toEqual([2, 1.8, 1.4, 0.7, null]);
});

test('two rows cross where they do in the picture, and not where they only meet at an end', () => {
  const across = (from: Vec3, to: Vec3): Vec3[] => [from, to];
  expect(doCross(across([0, 0, 0], [10, 0, 0]), across([5, -1, 9], [5, 1, 9]))).toBe(true);
  expect(doCross(across([0, 0, 0], [10, 0, 0]), across([0, 0, 0], [10, 3, 0]))).toBe(false);
  expect(doCross(across([0, 0, 0], [10, 0, 0]), across([0, 1, 0], [10, 1, 0]))).toBe(false);
});

test('one that is seen from end to end stays as it is', () => {
  const net = [row(0), row(1), row(2)];
  expect(roundedAtGaps(net)).toEqual(net);
});

test('the row on which a muscle goes on to the next part stays, and the one that crosses it is left out', () => {
  const [first, crossing, last] = [[[0, 0, 0], [10, 0, 0]], [[0, 4, 0], [10, 1, 0]], [[0, 2, 0], [10, 2, 0]]] as [Vec3[], Vec3[], Vec3[]];
  expect(withoutCrossingsUpTo([first, crossing, last])).toEqual([first, last]);
  expect(withoutCrossingsUpTo([first, last])).toEqual([first, last]);
  expect(withoutCrossingsUpTo([first, null, last])).toEqual([first, null, last]);
  expect(withoutCrossingsUpTo([first, null])).toEqual([first, null]);
});

test.each([{ flex: -25 }, { flex: -25, twist: 45 }])('with the leg at %o the gluteus goes on from the trunk to the thigh without a gap and without a step in its edges', (thighL) => {
  const skeleton = solvePose(completePose({ asanakit: 4, kind: 'pose', id: 'test', name: 'Test', figure: { joints: { thighL } } }));
  const sight: Sight = { toCamera: [0, 0, -1], inPicture: ([x, y, z]) => [-x, -y, -z], margin: 0.01, unit: 1, scale: 1, band: 0.0135, across: [0, 1], apart: null, isSeen: () => true };
  const [onTrunk, onThigh] = skinsOf(stripsFor('gluteusL', skeleton).map((strip) => ({ strip, sight })), [0, 1], 40).map(({ net }) => net.flatMap((row) => (row === null ? [] : [row])));
  if (onTrunk === undefined || onThigh === undefined) throw new Error('The gluteus has one piece only.');
  expect(onTrunk.at(-1)).toEqual(onThigh[0]);
  // At its two ends the muscle is round.
  const inner = [...onTrunk, ...onThigh.slice(1)].map((each) => Math.max(...each.map(([x]) => x))).slice(6, -6);
  for (const [i, x] of inner.slice(1).entries()) expect(Math.abs(x - (inner[i] as number))).toBeLessThan(0.006);
});
