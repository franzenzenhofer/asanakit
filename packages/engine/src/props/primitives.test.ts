import { describe, expect, test } from 'vitest';
import { cross3, dot3, len3, sub3, type Vec3 } from '../core/vec3.js';
import { boxTop, cylinderEnds, cylinderFaces, type Cylinder } from './primitives.js';

const LYING: Cylinder = { kind: 'cylinder', from: [0, 0.1, -0.2], to: [0, 0.1, 0.2], radius: 0.1 };
const UPRIGHT: Cylinder = { kind: 'cylinder', from: [0.1, 0, 0.1], to: [0.1, 0.3, 0.1], radius: 0.05 };
const SLANTED: Cylinder = { kind: 'cylinder', from: [0.3, 0, 0], to: [0, 0.4, 0.5], radius: 0.05 };

describe('the ends of a cylinder', () => {
  test.each([['lying', LYING], ['upright', UPRIGHT], ['slanted', SLANTED]])('are round, flat and square to its axis: %s', (_name, cylinder) => {
    const ends = cylinderEnds(cylinder);
    expect(ends).toHaveLength(2);
    ends.forEach(({ normal, corners }, i) => {
      const centre: Vec3 = i === 0 ? cylinder.from : cylinder.to;
      for (const corner of corners) {
        expect(len3(sub3(corner, centre))).toBeCloseTo(cylinder.radius, 6);
        expect(dot3(sub3(corner, centre), normal)).toBeCloseTo(0, 6);
      }
    });
  });

  test('look away from each other, out of the cylinder', () => {
    const [from, to] = cylinderEnds(LYING);
    expect(from?.normal[2]).toBeCloseTo(-1, 9);
    expect(to?.normal[2]).toBeCloseTo(1, 9);
  });

  test('go round against the clock as seen from outside, like the outline, so that a filled end stays filled', () => {
    for (const { normal, corners: [a, b, c] } of [LYING, UPRIGHT, SLANTED].flatMap(cylinderEnds)) {
      if (a === undefined || b === undefined || c === undefined) throw new Error('an end needs three corners');
      expect(dot3(cross3(sub3(b, a), sub3(c, b)), normal)).toBeGreaterThan(0);
    }
  });

  test('touch the floor that the cylinder lies on, and do not go below it', () => {
    const heights = cylinderEnds(LYING).flatMap(({ corners }) => corners.map((corner) => corner[1]));
    expect(Math.min(...heights)).toBeCloseTo(0, 9);
  });
});

test('all faces of a cylinder look out of it, and its strips lie on its round side', () => {
  for (const cylinder of [LYING, UPRIGHT, SLANTED]) {
    const middle: Vec3 = [0, 1, 2].map((i) => ((cylinder.from[i] as number) + (cylinder.to[i] as number)) / 2) as unknown as Vec3;
    const faces = cylinderFaces(cylinder);
    expect(faces).toHaveLength(2 + (faces[0]?.corners.length ?? 0));
    for (const { normal, corners } of faces) {
      expect(len3(normal)).toBeCloseTo(1, 9);
      const [first, ...others] = corners.map((corner) => dot3(sub3(corner, middle), normal)) as [number, ...number[]];
      expect(first).toBeGreaterThan(0);
      for (const other of others) expect(other).toBeCloseTo(first, 9);
    }
  }
});

test('the top of a box is its upper face', () => {
  const { corners } = boxTop({ kind: 'box', centre: [1, 1, 1], size: [2, 4, 6], turn: [0, 0, 0, 1] });
  expect(corners).toEqual([[0, 3, -2], [2, 3, -2], [2, 3, 4], [0, 3, 4]]);
});
