import { describe, expect, test } from 'vitest';
import { between, passageOfRound, passageOfTaper, type Round } from './round.js';

const ball = (x: number, y: number, depth: number, radius: number): Round =>
  ({ centre: [x, y, depth], halfAxes: [[radius, 0, 0], [0, radius, 0], [0, 0, radius]], ball: radius });

describe('the line of sight', () => {
  test('goes into a ball and out of it, and passes it by beside it', () => {
    const at = passageOfRound(ball(10, 20, 5, 4));
    expect(at(10, 20)).toEqual([9, 1]);
    const [near = NaN, far = NaN] = at(12, 20) ?? [];
    expect([near - 5, 5 - far]).toEqual([expect.closeTo(Math.sqrt(12), 9), expect.closeTo(Math.sqrt(12), 9)]);
    expect(at(15, 20)).toBeNull();
  });

  test('comes out of a slanting ellipsoid where its skin is', () => {
    // A long one in the plane of sight, its long axis half toward the camera.
    const slope = Math.SQRT1_2;
    const at = passageOfRound({ centre: [0, 0, 0], halfAxes: [[10 * slope, 0, 10 * slope], [0, 2, 0], [-2 * slope, 0, 2 * slope]], ball: null });
    const near = at(3, 0)?.[0] ?? NaN;
    const [along, across] = [(3 + near) * slope, (near - 3) * slope];
    expect((along / 10) ** 2 + (across / 2) ** 2).toBeCloseTo(1, 9);
  });

  test('through two balls and what lies between them never goes deeper than all balls on the way do', () => {
    const [from, to] = [ball(0, 0, 0, 10), ball(60, 0, 30, 5)];
    const at = passageOfTaper(from, to);
    const many = Array.from({ length: 401 }, (_, i) => passageOfRound(between(from, to, i / 400)));
    for (const [x, y] of [[0, 0], [20, 3], [33, -6], [50, 2], [63, 0]] as const) {
      const nearest = Math.max(...many.map((one) => one(x, y)?.[0] ?? -Infinity));
      expect(at(x, y)?.[0]).toBeCloseTo(nearest, 1);
    }
    expect(at(30, 12)).toBeNull();
  });
});
