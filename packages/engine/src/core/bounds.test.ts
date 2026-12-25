import { describe, expect, test } from 'vitest';
import { boundsOfPoints, boundsOfPoints3 } from './bounds.js';

describe('bounds', () => {
  test('boundsOfPoints is the smallest rectangle around the points', () => {
    expect(boundsOfPoints([[1, 5], [-2, 7], [0, 6]])).toEqual({ minX: -2, maxX: 1, minY: 5, maxY: 7 });
  });

  test('boundsOfPoints3 is the smallest box around the points', () => {
    expect(boundsOfPoints3([[1, 5, 0], [-2, 7, 3], [0, 6, -4]])).toEqual({ minX: -2, maxX: 1, minY: 5, maxY: 7, minZ: -4, maxZ: 3 });
  });

  test('one point has bounds without a size', () => {
    expect(boundsOfPoints([[3, 4]])).toEqual({ minX: 3, maxX: 3, minY: 4, maxY: 4 });
  });

  test('no points have no bounds, and that is an error', () => {
    expect(() => boundsOfPoints([])).toThrow('No points');
    expect(() => boundsOfPoints3([])).toThrow('No points');
  });
});
