import { expect, test } from 'vitest';
import type { Vec3 } from '../../core/vec3.js';
import { doCross, roundedAtGaps } from './strip-net.js';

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
