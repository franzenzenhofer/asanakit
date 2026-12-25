import { describe, expect, test } from 'vitest';
import type { Vec2 } from '../../core/vec2.js';
import { hullOutlines, hullPath, type Oval } from './hull.js';

const ball = (x: number, y: number, radius: number): Oval => ({ centre: [x, y], halfAxes: [[radius, 0], [0, radius], [0, 0]] });

/** Points along the drawn path, `steps` on each piece of it. */
const pointsOf = (d: string, steps = 8): Vec2[] => {
  let at: Vec2 = [0, 0];
  return [...d.matchAll(/([MLQ])([^A-Z]+)/g)].flatMap(([, command, written = '']) => {
    const n = written.split(',').map(Number);
    const to: Vec2 = [n.at(-2) as number, n.at(-1) as number];
    const from = at;
    const control: Vec2 = command === 'Q' ? [n[0] as number, n[1] as number] : [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2];
    at = to;
    if (command === 'M') return [to];
    return Array.from({ length: steps }, (_, i): Vec2 => {
      const t = (i + 1) / steps;
      const mix = (axis: 0 | 1): number => (1 - t) ** 2 * from[axis] + 2 * t * (1 - t) * control[axis] + t * t * to[axis];
      return [mix(0), mix(1)];
    });
  });
};

const extent = (points: readonly Vec2[], axis: 0 | 1): [number, number] => {
  const values = points.map((point) => point[axis]);
  return [Math.min(...values), Math.max(...values)];
};

describe('the band round ovals', () => {
  test('round one ball it is a circle', () => {
    for (const [x, y] of pointsOf(hullPath([ball(100, 100, 50)], 0))) expect(Math.hypot(x - 100, y - 100)).toBeCloseTo(50, 1);
  });

  test('round a slanting ellipsoid it reaches as far as the ellipsoid does', () => {
    const points = pointsOf(hullPath([{ centre: [100, 100], halfAxes: [[30, 40], [-8, 6], [3, 0]] }], 0));
    expect(extent(points, 0)[1]).toBeCloseTo(100 + Math.hypot(30, 8, 3), 1);
    expect(extent(points, 1)[0]).toBeCloseTo(100 - Math.hypot(40, 6), 1);
  });

  test('between two balls it runs straight along the line that touches both', () => {
    const points = pointsOf(hullPath([ball(100, 100, 40), ball(300, 100, 20)], 0));
    // The touching line leans by asin((40 - 20) / 200) = 5.74 degrees: halfway, where the radius is 30, it is 30 / cos away.
    const halfway = points.filter(([x, y]) => Math.abs(x - 200) < 13 && y < 100);
    expect(halfway.length).toBeGreaterThan(0);
    for (const [x, y] of halfway) expect(100 - y).toBeCloseTo((30 - (x - 200) * 0.1) / Math.sqrt(1 - 0.01), 1);
  });

  test('an oval inside another one leaves no trace', () => {
    expect(hullPath([ball(100, 100, 50), ball(110, 100, 20)], 0)).toBe(hullPath([ball(100, 100, 50)], 0));
  });

  test('a margin moves the whole outline by the same distance', () => {
    for (const margin of [-6, 6]) {
      const points = pointsOf(hullPath([ball(100, 100, 40), ball(300, 100, 40)], margin));
      expect(extent(points, 0)[0]).toBeCloseTo(60 - margin, 1);
      expect(extent(points, 1)[1]).toBeCloseTo(140 + margin, 1);
    }
  });

  test('it always turns the same way, so it has no dent and never crosses itself', () => {
    const points = pointsOf(hullPath([ball(100, 100, 40), ball(300, 140, 20), { centre: [180, 30], halfAxes: [[50, 9], [2, 8], [0, 0]] }], 0));
    const turns = points.map((b, i) => {
      const a = points.at(i - 1) as Vec2;
      const c = points[(i + 1) % points.length] as Vec2;
      return (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]);
    });
    // Printed numbers are rounded, so a straight line may bend by a trace.
    expect(Math.min(...turns)).toBeGreaterThan(-0.05);
  });

  test('an oval without any size counts as its centre', () => {
    const speck: Oval = { centre: [200, 100], halfAxes: [[0, 0], [0, 0], [0, 0]] };
    expect(extent(pointsOf(hullPath([ball(100, 100, 50), speck], 0)), 0)[1]).toBeCloseTo(200, 3);
    expect(new Set(pointsOf(hullPath([speck], 0)).map(String))).toEqual(new Set(['200,100']));
  });
});

test('as corners it is the same outline, and it runs clockwise in the picture', () => {
  const ovals = [ball(100, 100, 40), ball(300, 140, 20)];
  const [corners] = hullOutlines(ovals, [6]) as [Vec2[]];
  for (const axis of [0, 1] as const) {
    extent(pointsOf(hullPath(ovals, 6)), axis).forEach((end, i) => expect(extent(corners, axis)[i]).toBeCloseTo(end, 0));
  }
  const area = corners.reduce((sum, [x, y], i) => {
    const [nextX, nextY] = corners[(i + 1) % corners.length] as Vec2;
    return sum + (x * nextY - nextX * y) / 2;
  }, 0);
  expect(area).toBeGreaterThan(0);
});
