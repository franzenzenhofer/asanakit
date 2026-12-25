import { describe, expect, test } from 'vitest';
import type { Vec2 } from '../core/vec2.js';
import { closedSpline } from './spline.js';

/** The bytes every figure with a trunk was drawn with before the engine had its own curve. */
const CURVES: readonly (readonly [string, readonly Vec2[], string])[] = [
  [
    'three points',
    [[0, 0], [10, 0], [0, 10]],
    'M0,0C1.667,-1.667,9.47,-1.28,10,0C10.631,1.523,1.523,10.631,0,10C-1.28,9.47,-1.667,1.667,0,0',
  ],
  [
    'unevenly spaced points',
    [[0, 0], [1, 0], [9, 4], [3, 16]],
    'M0,0C0.218,-0.263,0.527,-0.112,1,0C2.415,0.334,8.266,1.798,9,4C9.899,6.697,4.48,16.207,3,16C1.369,15.772,-0.879,1.059,0,0',
  ],
  [
    'a point given twice in a row',
    [[0, 0], [10, 0], [10, 0], [0, 10]],
    'M0,0C1.667,-1.667,10,0,10,0C10,0,10,0,10,0C10,0,1.523,10.631,0,10C-1.28,9.47,-1.667,1.667,0,0',
  ],
  [
    'a last point equal to the first',
    [[0, 0], [10, 0], [0, 10], [0, 0]],
    'M0,0C0,0,9.47,-1.28,10,0C10.631,1.523,1.523,10.631,0,10C-1.28,9.47,0,0,0,0C0,0,0,0,0,0',
  ],
  [
    'every point in one place',
    [[5, 5], [5, 5], [5, 5]],
    'M5,5C5,5,5,5,5,5C5,5,5,5,5,5C5,5,5,5,5,5',
  ],
  [
    'a trunk from the front',
    [[100, 40], [60, 50], [70, 150], [100, 155], [130, 150], [140, 50]],
    'M100,40C86.667,40,67.294,39.632,60,50C48.613,66.187,57.09,136.216,70,150C77.102,157.583,90,155,100,155C110,155,122.898,157.583,130,150C142.91,136.216,151.387,66.187,140,50C132.706,39.632,113.333,40,100,40',
  ],
  [
    'a trunk from the side, left and right in one place',
    [[104, 40], [100, 50], [100, 150], [98, 155], [100, 150], [100, 50]],
    'M104,40C104,40,101.004,44.787,100,50C96.941,65.884,102.332,137.892,100,150C99.459,152.81,98,155,98,155C98,155,99.459,152.81,100,150C102.332,137.892,96.941,65.884,100,50C101.004,44.787,104,40,104,40',
  ],
];

describe('closedSpline', () => {
  test.each(CURVES)('%s', (_, points, d) => {
    expect(closedSpline(points)).toBe(d);
  });

  test.each([1e-13, -1e-13])('points that only the last bit keeps apart (%s) count as one', (noise) => {
    // In profile the left and the right shoulder are one point, but not to the last bit on every machine.
    const trunk = (x: number): Vec2[] => [[104, 40], [100.0005, 50], [x, 50], [100, 150], [98, 155]];
    expect(closedSpline(trunk(100.0005 + noise))).toBe(closedSpline(trunk(100.0005)));
  });

  test('refuses fewer than three points: they enclose nothing', () => {
    expect(() => closedSpline([[0, 0], [10, 0]])).toThrow('A closed curve needs at least 3 points, got 2.');
  });

  test('refuses a point that is not a number', () => {
    expect(() => closedSpline([[0, 0], [Number.NaN, 0], [0, 10]])).toThrow('Path command "C"');
  });
});
