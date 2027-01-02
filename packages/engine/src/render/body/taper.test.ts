import { describe, expect, test } from 'vitest';
import { add, dot, len, scale, sub, type Vec2 } from '../../core/vec2.js';
import { type Taper, taperBeyond, taperOutline, taperPath } from './taper.js';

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

  // A shin that lies on the floor, seen from its end: knee and ankle both touch the line of the floor.
  test('has as many corners at every margin, also where the two discs touch from inside', () => {
    const taper: Taper = { from: { centre: [0, 0], radius: 29.7 }, to: { centre: [0, 29.7 - 16.3], radius: 16.3 } };
    const counts = Array.from({ length: 100 }, (_, i) => taperOutline(taper, i * 0.37).length);
    expect(new Set(counts).size).toBe(1);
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

/** On a page printed at 2400 points the head has a radius of 100 of them: of less than a third of one nobody sees that a curve is made of corners. */
const SMOOTH = 0.003;

test('as corners the end of a limb is smooth at the size of a printed page', () => {
  const corners = taperOutline({ from: { centre: [0, 0], radius: 1 }, to: { centre: [0.1, 0], radius: 0.5 } }, 0);
  const middles = corners.map((corner, i) => len(scale(add(corner, corners[(i + 1) % corners.length] as Vec2), 0.5)));
  expect(1 - Math.min(...middles)).toBeLessThan(SMOOTH);
});
