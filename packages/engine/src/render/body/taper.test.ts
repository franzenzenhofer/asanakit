import { describe, expect, test } from 'vitest';
import { add, dot, len, scale, sub, type Vec2 } from '../../core/vec2.js';
import { openingPath, type Taper, taperBeyond, taperOutline, taperPath } from './taper.js';

const pointsOf = (path: string): Vec2[] =>
  [...path.matchAll(/(-?[\d.]+),(-?[\d.]+)(?=[A-Z])/g)].map((m): Vec2 => [Number(m[1]), Number(m[2])]);

const LEANING: Taper = { from: { centre: [40, 30], radius: 20 }, to: { centre: [130, 150], radius: 9 } };

describe('two discs and what lies between them', () => {
  test.each([
    ['getting thinner', LEANING],
    ['getting thicker', { from: LEANING.to, to: LEANING.from }],
  ])('the sides touch both circles and cut neither, %s', (_, taper) => {
    // Start of the first side, its end, the tip, start of the second side, its end, the back.
    const [a, b, tip, c, d, back] = pointsOf(taperPath(taper)) as [Vec2, Vec2, Vec2, Vec2, Vec2, Vec2];
    const { from, to } = taper;
    for (const [start, end] of [[a, b], [d, c]] as const) {
      for (const [point, disc] of [[start, from], [end, to]] as const) {
        const spoke = sub(point, disc.centre);
        expect(len(spoke)).toBeCloseTo(disc.radius, 2);
        expect(dot(spoke, sub(end, start)) / len(sub(end, start)), 'a side at right angles to the spoke').toBeCloseTo(0, 2);
      }
    }
    expect(len(sub(tip, back)), 'from end to end').toBeCloseTo(len(sub(to.centre, from.centre)) + 29, 2);
  });

  test.each([
    ['a smaller one inside it', { centre: [44, 33], radius: 9 }],
    ['one that touches it from inside', { centre: [51, 30], radius: 9 }],
    ['an equal one on top of it', { centre: [40, 30], radius: 20 }],
  ] as const)('a disc with %s is that disc alone, from either end', (_, inner) => {
    const outer = LEANING.from;
    const circle = 'M60,30A20,20,0,0,1,20,30A20,20,0,0,1,60,30Z';
    expect(taperPath({ from: outer, to: inner })).toBe(circle);
    expect(taperPath({ from: inner, to: outer })).toBe(circle);
  });

  test('a disc that barely looks out of the other keeps the size of both', () => {
    const points = pointsOf(taperPath({ from: LEANING.from, to: { centre: [51.001, 30], radius: 9 } }));
    const across = points.map(([x]) => x);
    expect(Math.min(...across)).toBeCloseTo(20, 2);
    expect(Math.max(...across)).toBeCloseTo(60.001, 2);
  });
});

describe('the opening of a limb at a joint', () => {
  const joint: Vec2 = [0, 0];
  const LINE = 2;
  const limb = (centre: Vec2, radius: number): Taper => ({ from: { centre: joint, radius: 10 }, to: { centre, radius } });

  test('reaches from the joint over the round end of the next segment, between the two lines', () => {
    // That end has the radius 10, and its line reaches to 11.
    expect(openingPath(limb([100, 0], 10), LINE, 10)).toBe('M0,-9L12,-9L12,9L0,9Z');
  });

  test('reaches farther where the part that lies over the joint does, such as a heel over a shin', () => {
    expect(openingPath(limb([100, 0], 10), LINE, 30)).toBe('M0,-9L32,-9L32,9L0,9Z');
  });

  test.each([
    ['long', limb([60, 80], 6)],
    ['short, with a thinner end', limb([5, 0], 7)],
    ['short, with an equal end', limb([0, 5], 10)],
    ['short, with a thicker end', limb([8, 0], 14)],
    ['seen from its thin end, the thick one wide around it', limb([2, 0], 18)],
    ['seen from its thin end, the thick one just around it', limb([3, 0], 14)],
    ['seen from its thick end', limb([1, 0], 4)],
  ])('stays between the lines of the segment: %s', (_, taper) => {
    const { centre, radius } = taper.to;
    const points = pointsOf(openingPath(taper, LINE, 10));
    expect(points.length).toBeGreaterThan(1);
    const alongTo = scale(centre, 1 / len(centre));
    for (const point of points) {
      // In the taper: in the ball of some point of the way between the two ends.
      const depths = Array.from({ length: 1001 }, (_unused, i) => {
        const t = i / 1000;
        return 10 + (radius - 10) * t - LINE / 2 - len(sub(point, scale(alongTo, len(centre) * t)));
      });
      expect(Math.max(...depths), `${point.join()} between the lines`).toBeGreaterThan(-0.01);
    }
  });

  test('is all of a segment that is too short', () => {
    const inside: Taper = { from: { centre: joint, radius: 9 }, to: { centre: [5, 0], radius: 9 } };
    expect(openingPath(limb([5, 0], 10), LINE, 10)).toBe(taperPath(inside));
  });
});

describe('a taper as corners', () => {
  const distanceTo = ({ from, to }: Taper, point: Vec2): number =>
    Math.min(...Array.from({ length: 1001 }, (_, i) => {
      const t = i / 1000;
      const centre: Vec2 = [from.centre[0] + (to.centre[0] - from.centre[0]) * t, from.centre[1] + (to.centre[1] - from.centre[1]) * t];
      return len(sub(point, centre)) - (from.radius + (to.radius - from.radius) * t);
    }));

  test.each([
    ['seen from its side', LEANING],
    ['seen from its end', { from: LEANING.from, to: { centre: [44, 33], radius: 9 } }],
  ] as const)('is as far outside the shape as the margin says, all round: %s', (_, taper) => {
    const corners = taperOutline(taper, 7);
    expect(corners.length).toBeGreaterThan(12);
    for (const corner of corners) expect(distanceTo(taper, corner)).toBeCloseTo(7, 1);
  });

  test('a limb that points at the camera is round too, where one end nearly covers the other', () => {
    const taper: Taper = { from: { centre: [0, 0], radius: 17 }, to: { centre: [5.1, 0], radius: 12 } };
    const corners = taperOutline(taper, 7);
    corners.forEach((corner, i) => {
      const middle = scale(add(corner, corners[(i + 1) % corners.length] as Vec2), 0.5);
      expect(Math.abs(distanceTo(taper, middle) - 7), `between corner ${i} and the next`).toBeLessThan(0.2);
    });
  });

  test('beyond a distance it begins just there, as thick as it is there', () => {
    const limb: Taper = { from: { centre: [0, 0], radius: 10 }, to: { centre: [100, 0], radius: 5 } };
    const beyond = taperBeyond(limb, 30) as Taper;
    expect(beyond.from.centre[0] - beyond.from.radius).toBeCloseTo(30, 9);
    expect(beyond.from.radius).toBeCloseTo(10 - beyond.from.centre[0] / 20, 9);
    expect(beyond.to).toEqual(limb.to);
    expect(taperBeyond(limb, 95)).toBeNull();
  });
});
