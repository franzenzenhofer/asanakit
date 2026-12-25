import { describe, expect, test } from 'vitest';
import type { Vec2 } from '../../core/vec2.js';
import { getStroke } from './perfect-freehand.js';

const PEN = { size: 100, thinning: 0.3, smoothing: 0.62, streamline: 0.45, easing: (t: number): number => Math.sin((t * Math.PI) / 2) };

const line = (count: number, step: number): Vec2[] => Array.from({ length: count }, (_, i): Vec2 => [i * step, i * step * 0.25]);

/** How many points, the area inside and the way around: together they notice any point that moves. */
const measure = (outline: readonly Vec2[]): number[] => {
  const edges = outline.map((a, i) => [a, outline[(i + 1) % outline.length] ?? a] as const);
  const area = edges.reduce((sum, [a, b]) => sum + a[0] * b[1] - b[0] * a[1], 0) / 2;
  return [outline.length, area, edges.reduce((sum, [a, b]) => sum + Math.hypot(a[0] - b[0], a[1] - b[1]), 0)];
};

/** The measures are those of the outlines that the npm package perfect-freehand 1.2.3 gave for the same points. */
describe('the vendored pen draws what perfect-freehand 1.2.3 drew', () => {
  test.each<[string, Vec2[], number[]]>([
    ['a line', line(9, 200), [60, 193003.53364, 3964.297519]],
    ['two points', line(2, 900), [52, 120645.147756, 2540.885061]],
    ['a line shorter than the nib', line(9, 5), [46, 30240.967205, 878.697282]],
    ['a line shorter than the noise limit', line(9, 0.1), [44, 23882.08519, 777.809751]],
    ['a sharp turn and back again', [...line(6, 150), ...line(5, 150).reverse(), ...line(6, 150)], [124, 258627.201262, 5462.740325]],
    ['a closed square', [[0, 0], [400, 0], [800, 0], [800, 400], [800, 800], [400, 800], [0, 800], [0, 400], [0, 0]], [60, 262594.008848, 5913.839814]],
    ['a pen that does not move', [[7, 7], [7, 7]], [13, 11577.6603, 385.213087]],
  ])('%s', (_name, points, expected) => {
    const measured = measure(getStroke(points, PEN));
    expect(measured).toHaveLength(expected.length);
    measured.forEach((value, i) => expect(value).toBeCloseTo(expected[i] ?? NaN, 5));
  });

  test('no points leave no ink', () => expect(getStroke([], PEN)).toEqual([]));
});
