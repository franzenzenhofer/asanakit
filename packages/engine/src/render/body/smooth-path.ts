/** A line through the corners of an outline as a smooth path. The corners stand close together on a curve, and a real corner stays one. */
import { dist, lerp, type Vec2 } from '../../core/vec2.js';
import { CLOSE, lineTo, moveTo, quadraticTo } from '../path.js';

/** The cosine of the sharpest turn, 35 degrees, that is a step along a curve. Twice the turn from one corner of an outline to the next is less. */
const CURVE = 0.82;

/** Corners this near to each other, in picture units, are one. */
const SAME_POINT = 0.01;

const isCurve = (a: Vec2, b: Vec2, c: Vec2): boolean => {
  const [x, y, u, v] = [b[0] - a[0], b[1] - a[1], c[0] - b[0], c[1] - b[1]];
  return x * u + y * v > CURVE * Math.sqrt((x * x + y * y) * (u * u + v * v));
};

const withoutDoubles = (points: readonly Vec2[]): Vec2[] => {
  const all: Vec2[] = [];
  for (const point of points) if (all.length === 0 || dist(all.at(-1) as Vec2, point) > SAME_POINT) all.push(point);
  return all;
};

/** From the middle of one edge over the corner to the middle of the next. */
const roundCorner = (a: Vec2, b: Vec2, c: Vec2): string => {
  const end = lerp(b, c, 0.5);
  return isCurve(a, b, c) ? quadraticTo(b, end) : lineTo(b) + lineTo(end);
};

export const smoothPath = (line: readonly Vec2[]): string => {
  const points = withoutDoubles(line);
  const [first, last] = [points[0], points.at(-1)];
  if (first === undefined || last === undefined || points.length < 2) return '';
  if (points.length > 3 && dist(first, last) <= SAME_POINT) {
    const ring = points.slice(0, -1);
    const at = (i: number): Vec2 => ring[i % ring.length] as Vec2;
    return moveTo(lerp(at(0), at(1), 0.5)) + ring.map((_, i) => roundCorner(at(i), at(i + 1), at(i + 2))).join('') + CLOSE;
  }
  const bends = points.slice(1, -1).map((point, i) => roundCorner(points[i] as Vec2, point, points[i + 2] as Vec2));
  return moveTo(first) + bends.join('') + lineTo(last);
};
