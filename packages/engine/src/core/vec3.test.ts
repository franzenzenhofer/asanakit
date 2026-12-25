import { describe, expect, test } from 'vitest';
import { add3, cross3, dot3, interiorAngle3, len3, lerp3, midpoint3, normalize3, scale3, sub3, type Vec3 } from './vec3.js';

const A: Vec3 = [1, 2, 3];
const B: Vec3 = [4, -5, 6];

describe('vec3', () => {
  test('add3 and sub3 combine components', () => {
    expect(add3(A, B)).toEqual([5, -3, 9]);
    expect(sub3(A, B)).toEqual([-3, 7, -3]);
  });

  test('scale3 multiplies every component', () => {
    expect(scale3(B, 0.5)).toEqual([2, -2.5, 3]);
  });

  test('dot3 sums the products of the components', () => {
    expect(dot3(A, B)).toBe(12);
  });

  test('cross3 is at right angles to both vectors, by the right hand', () => {
    expect(cross3([1, 0, 0], [0, 1, 0])).toEqual([0, 0, 1]);
    expect(cross3(A, B)).toEqual([27, 6, -13]);
  });

  test('cross3 of two vectors along one line is zero', () => {
    expect(len3(cross3(A, scale3(A, -2)))).toBe(0);
  });

  test('len3 is the euclidean length, and 0 for the zero vector', () => {
    expect(len3([2, 3, 6])).toBe(7);
    expect(len3([0, 0, 0])).toBe(0);
  });

  test('lerp3 walks from the first point to the second, midpoint3 half of the way', () => {
    expect(lerp3(A, B, 0)).toEqual(A);
    expect(lerp3([0, 0, 0], [4, 8, -4], 0.25)).toEqual([1, 2, -1]);
    expect(midpoint3([0, 0, 0], [4, 8, -4])).toEqual([2, 4, -2]);
  });

  test('changes no vector it is given', () => {
    const a = Object.freeze([1, 2, 3] as const);
    const b = Object.freeze([4, 5, 6] as const);
    for (const make of [add3, sub3, cross3, midpoint3]) expect(make(a, b)).not.toBe(a);
  });
});

describe('normalize3', () => {
  test.each<[string, Vec3]>([['long', [30, -40, 120]], ['of length 1', [0, 1, 0]], ['tiny', [1e-100, 2e-100, -2e-100]]])(
    'gives a %s vector the length 1 and keeps its direction',
    (_, v) => {
      const unit = normalize3(v);
      expect(len3(unit)).toBeCloseTo(1, 15);
      expect(dot3(unit, v) / len3(v)).toBeCloseTo(1, 15);
    },
  );

  test('works in double precision', () => {
    expect(normalize3([1, 1, 0])[0]).toBeCloseTo(Math.SQRT1_2, 15);
  });

  test.each<[string, Vec3]>([['the zero vector', [0, 0, 0]], ['an endless vector', [Infinity, 0, 0]], ['a broken vector', [NaN, 0, 1]]])(
    'refuses %s, which has no direction',
    (_, v) => {
      expect(() => normalize3(v)).toThrow(`The vector [${v.join(', ')}] has no direction`);
    },
  );
});

describe('interiorAngle3', () => {
  test('measures the angle at the middle point, in any plane', () => {
    expect(interiorAngle3([1, 0, 0], [0, 0, 0], [0, 0, 5])).toBeCloseTo(90, 10);
    expect(interiorAngle3([1, 1, 2], [1, 1, 1], [1, 2, 2])).toBeCloseTo(45, 10);
  });

  test('is exact on a straight and on a folded limb, however rounding falls', () => {
    expect(interiorAngle3([0.1, 0.3, 0.2], [0, 0, 0], [-0.7, -2.1, -1.4])).toBeCloseTo(180, 10);
    expect(interiorAngle3([0.1, 0.3, 0.2], [0, 0, 0], [0.7, 2.1, 1.4])).toBeCloseTo(0, 10);
  });

  test('is null where two of the points are one', () => {
    expect(interiorAngle3([2, 2, 2], [2, 2, 2], [5, 5, 5])).toBeNull();
    expect(interiorAngle3([5, 5, 5], [2, 2, 2], [2, 2, 2])).toBeNull();
  });
});
