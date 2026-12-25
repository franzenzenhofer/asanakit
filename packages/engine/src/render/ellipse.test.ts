import { describe, expect, test } from 'vitest';
import type { Vec2 } from '../core/vec2.js';
import { arrivalAt, type Ellipse, ellipsePath } from './ellipse.js';

const UPRIGHT: Ellipse = { centre: [50, 40], across: [10, 0], down: [0, 20] };

describe('an ellipse as a path', () => {
  test('is four cubic curves', () => {
    expect(ellipsePath(UPRIGHT)).toBe('M60,40C60,51.046,55.523,60,50,60C44.477,60,40,51.046,40,40C40,28.954,44.477,20,50,20C55.523,20,60,28.954,60,40Z');
  });

  test('lies at an angle when its two directions do', () => {
    const path = ellipsePath({ centre: [0, 0], across: [3, 1], down: [1, 2] });
    expect(path).toMatch(/^M3,1C/);
    expect(path).toContain(',1,2C');
    expect(path).toContain(',-3,-1C');
  });
});

describe('where a way into the ellipse meets its outline', () => {
  const meets = (start: Vec2, corner: Vec2): Vec2 => arrivalAt(UPRIGHT, start, corner).map((v) => Math.round(v * 1e6) / 1e6) as [number, number];

  test('on the straight line, when it ends inside', () => {
    expect(meets([50, 90], [50, 50])).toEqual([50, 60]);
    expect(meets([80, 40], [45, 40])).toEqual([60, 40]);
  });

  test('past the corner, on the way to the middle, when it ends short of the outline', () => {
    expect(meets([50, 90], [50, 65])).toEqual([50, 60]);
    expect(meets([90, 90], [70, 40])).toEqual([60, 40]);
  });

  test('nowhere, when it starts inside: it stays where it is', () => {
    expect(meets([52, 45], [50, 40])).toEqual([52, 45]);
  });
});
