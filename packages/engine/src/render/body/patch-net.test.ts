import { describe, expect, test } from 'vitest';
import type { Vec2 } from '../../core/vec2.js';
import type { Vec3 } from '../../core/vec3.js';
import { type IsSeen, type Net, seenRings } from './patch-net.js';

/** A flat patch of 40 by 40 with a point every 5. */
const NET: Net = Array.from({ length: 9 }, (_, i) => Array.from({ length: 9 }, (__, j): Vec3 => [j * 5, i * 5, 0]));

const areaOf = (ring: readonly Vec2[]): number => ring.reduce((sum, [x, y], i) => {
  const [nextX, nextY] = ring[(i + 1) % ring.length] as Vec2;
  return sum + (x * nextY - nextX * y) / 2;
}, 0);

const areas = (isSeen: IsSeen, net = NET): number[] => seenRings(net, isSeen).map(areaOf).sort((a, b) => a - b);

describe('what is seen of a patch', () => {
  test('is all of it where nothing lies over it, and nothing where something does', () => {
    expect(areas(() => true)).toEqual([1600]);
    expect(areas(() => false)).toEqual([]);
  });

  test('ends at the exact place where something begins', () => {
    const [ring] = seenRings(NET, ([x]) => x < 17.3) as [Vec2[]];
    expect(Math.max(...ring.map(([x]) => x))).toBeCloseTo(17.3, 1);
    // The edge is found to a 128th of the 5 between two points, all along its 40.
    expect(Math.abs(areaOf(ring) - 17.3 * 40)).toBeLessThan((5 / 128) * 40);
  });

  test('is two pieces on both sides of an arm', () => {
    expect(areas(([x]) => x < 12 || x > 28)).toEqual([expect.closeTo(480, -1), expect.closeTo(480, -1)]);
  });

  test('has a hole where something lies in its middle: its line runs the other way', () => {
    const [hole = 0, whole = 0] = areas(([x, y]) => Math.hypot(x - 20, y - 20) > 9);
    expect(whole).toBe(1600);
    expect(hole).toBeLessThan(-200);
    expect(hole).toBeGreaterThan(-Math.PI * 81);
  });

  test('ends at the last row that is turned to the camera', () => {
    expect(areas(() => true, NET.map((row, i) => (i > 4 ? null : row)))).toEqual([800]);
  });
});
