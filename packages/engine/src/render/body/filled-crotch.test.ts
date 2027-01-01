import { expect, test } from 'vitest';
import type { Vec2 } from '../../core/vec2.js';
import { outlineOf } from './convex.js';
import { archBeside } from './filled-crotch.js';
import { spanInside } from './spans.js';
import type { Taper } from './taper.js';

/** A thigh that hangs down from a hip at this place. */
const thigh = (x: number, foot = x): Taper => ({ from: { centre: [x, 0], radius: 20 }, to: { centre: [foot, 250], radius: 20 } });

/** Whether the arch fills a place. */
const fills = (pieces: readonly Vec2[][], [x, y]: Vec2): boolean =>
  pieces.some((corners) => [corners, corners.toReversed()].some((way) => spanInside({ from: [x - 0.01, y], to: [x + 0.01, y] }, outlineOf(way), 0) !== null));

test('each thigh fills its corner under the trunk, and the middle stays open', () => {
  const [left, right] = [archBeside(thigh(0), thigh(140), 1000), archBeside(thigh(140), thigh(0), 1000)];
  expect([fills(left, [23, 23]), fills(right, [117, 23])]).toEqual([true, true]);
  expect([fills(left, [70, 23]), fills(right, [70, 23]), fills(left, [50, 50])]).toEqual([false, false, false]);
});

test('there is no light between the arch and the trunk', () => {
  expect(fills(archBeside(thigh(0), thigh(140), 1000), [40, 19])).toBe(true);
});

test('thighs that lie over each other have no arch', () => {
  expect(archBeside(thigh(0), thigh(30), 1000)).toEqual([]);
  expect(archBeside(thigh(0), thigh(0), 1000)).toEqual([]);
});
