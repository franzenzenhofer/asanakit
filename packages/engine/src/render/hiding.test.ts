import { describe, expect, test } from 'vitest';
import type { Vec3 } from '../core/vec3.js';
import type { Box, Cylinder, Polygon, Polyline, Surface } from '../props/primitives.js';
import { besideOf, edgesOf, hidingOf } from './hiding.js';
import type { Segment } from './paint-order.js';

const FROM_FRONT = (point: Vec3): Vec3 => point;
const FROM_BEHIND = ([x, y, z]: Vec3): Vec3 => [-x, y, -z];

/** An upright line one unit high at this depth. */
const upright = (z: number, x = 0): Segment[] => [[[x, 0, z], [x, 1, z]]];

const BLOCK: Box = { kind: 'box', centre: [0, 0.5, 0], size: [0.4, 1, 0.2], turn: [0, 0, 0, 1] };
const ROLL: Cylinder = { kind: 'cylinder', from: [-0.5, 0.5, 0], to: [0.5, 0.5, 0], radius: 0.1 };
const SHEET: Polygon = { kind: 'polygon', corners: [[-1, 0, 0], [1, 0, 0], [1, 1, 0], [-1, 1, 0]] };
const WALL: Surface = { ...SHEET, kind: 'surface' };
const CORD: Polyline = { kind: 'polyline', points: [[-1, 0.5, 0], [1, 0.5, 0]], radius: 0.01 };

describe.each([['a block', BLOCK], ['a bolster', ROLL], ['a flat sheet', SHEET], ['a cord', CORD]] as const)('%s', (_, shape) => {
  test('hides what is behind it from the camera, and nothing in front of it', () => {
    expect(hidingOf(shape, FROM_FRONT)(upright(-0.5))).toBe(true);
    expect(hidingOf(shape, FROM_FRONT)(upright(0.5))).toBe(false);
    expect(hidingOf(shape, FROM_BEHIND)(upright(-0.5))).toBe(false);
    expect(hidingOf(shape, FROM_BEHIND)(upright(0.5))).toBe(true);
  });
});

test('beside a block is what is beyond its side, and not what stands before it, behind it or on top of it', () => {
  const beside = besideOf(BLOCK, FROM_FRONT);
  expect([beside(upright(0, 0.3)), beside(upright(0.5)), beside(upright(-0.5)), beside([[[0, 1, 0], [0, 2, 0]]])]).toEqual([true, false, false, false]);
});

test('a wall hides nobody, from whichever side it is seen', () => {
  for (const view of [FROM_FRONT, FROM_BEHIND]) for (const z of [-0.5, 0.5]) expect(hidingOf(WALL, view)(upright(z))).toBe(false);
});

test('what stands on a surface may sink into it by a hair', () => {
  const floor: Box = { kind: 'box', centre: [0, -0.05, 0], size: [2, 0.1, 2], turn: [0, 0, 0, 1] };
  const fromBelow = ([x, y, z]: Vec3): Vec3 => [x, z, -y];
  expect(hidingOf(floor, fromBelow)([[[0, -0.002, 0], [0, 1, 0]]])).toBe(true);
  expect(hidingOf(floor, fromBelow)([[[0, -0.05, 0], [0, 1, 0]]])).toBe(false);
});

test('a cord hides only what it crosses', () => {
  expect(hidingOf(CORD, FROM_FRONT)(upright(-0.5, 2))).toBe(false);
});

test('the edges of a shape lie on it', () => {
  expect(edgesOf(CORD)).toEqual([[[-1, 0.5, 0], [1, 0.5, 0]]]);
  expect(edgesOf(SHEET)).toHaveLength(4);
  for (const [x, y, z] of edgesOf(BLOCK).flat()) expect([Math.abs(x), Math.abs(y - 0.5), Math.abs(z)]).toEqual([0.2, 0.5, 0.1]);
  for (const [, y, z] of edgesOf(ROLL).flat()) expect(Math.hypot(y - 0.5, z)).toBeCloseTo(0.1, 9);
});
