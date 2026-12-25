import { describe, expect, test } from 'vitest';
import { add, angleOf, dist, dot, fromPolar, interiorAngle, len, lerp, normalLeft, scale, sub } from './vec2.js';

describe('vec2', () => {
  test('add and sub combine components', () => {
    expect(add([1, 2], [3, 4])).toEqual([4, 6]);
    expect(sub([3, 4], [1, 2])).toEqual([2, 2]);
  });

  test('scale multiplies both components', () => {
    expect(scale([2, -3], 2.5)).toEqual([5, -7.5]);
  });

  test('dist measures euclidean distance', () => {
    expect(dist([0, 0], [3, 4])).toBeCloseTo(5, 10);
  });

  test('fromPolar builds a vector from degrees and length in math coordinates', () => {
    const [px, py] = fromPolar(90, 2);
    expect(px).toBeCloseTo(0, 10);
    expect(py).toBeCloseTo(2, 10);
  });

  test('angleOf is the inverse of fromPolar', () => {
    expect(angleOf(fromPolar(137, 3))).toBeCloseTo(137, 10);
  });

  test('len and dot measure a vector, and 0 is an answer for the zero vector', () => {
    expect(len([3, -4])).toBe(5);
    expect(len([0, 0])).toBe(0);
    expect(dot([1, 2], [3, 4])).toBe(11);
  });

  test('lerp walks from the first point to the second', () => {
    expect(lerp([0, 0], [10, 20], 0.25)).toEqual([2.5, 5]);
  });

  test('normalLeft is the unit vector to the left of the way', () => {
    expect(normalLeft([1, 1], [5, 1])).toEqual([-0, 1]);
    expect(normalLeft([0, 0], [0, -2])).toEqual([1, 0]);
  });

  test('two landmarks behind one another in the picture have no way between them, so no left', () => {
    expect(normalLeft([2, 3], [2, 3])).toEqual([0, 0]);
  });
});

describe('interiorAngle', () => {
  test('measures the joint angle at the middle point', () => {
    expect(interiorAngle([1, 0], [0, 0], [0, 1])).toBeCloseTo(90, 8);
    // A straight line is 180 degrees: a fully extended limb.
    expect(interiorAngle([-1, 0], [0, 0], [1, 0])).toBeCloseTo(180, 8);
  });

  test('is a number however rounding falls on a straight or a folded limb', () => {
    expect(interiorAngle([0.1, 0.3], [0, 0], [0.7, 2.1])).toBeCloseTo(0, 5);
    expect(interiorAngle([0.1, 0.3], [0, 0], [-0.7, -2.1])).toBeCloseTo(180, 5);
  });

  test('is 0 where one of the limbs points at the camera and has no length', () => {
    expect(interiorAngle([2, 2], [2, 2], [5, 5])).toBe(0);
  });
});
