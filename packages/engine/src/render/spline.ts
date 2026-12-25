/**
 * A smooth closed curve through points: a centripetal Catmull-Rom spline, written
 * as cubic Bezier curves.
 *
 * Centripetal means that the curve spends the square root of the distance between
 * two points on the way between them. That is the one choice that never makes a
 * loop or a cusp between two points, however unevenly they are spaced.
 *
 * Formula: C. Yuksel, S. Schaefer, J. Keyser, "Parameterization and applications of
 * Catmull-Rom curves", Computer-Aided Design 43 (2011), the conversion to Bezier form.
 */
import { add, dist, scale, sub, type Vec2 } from '../core/vec2.js';
import { cubicTo, moveTo } from './path.js';

/** Three points of the curve in the order they are passed; the handle belongs to the middle one. */
interface Passage {
  readonly before: Vec2;
  readonly knot: Vec2;
  readonly after: Vec2;
}

/**
 * Points closer than this, in picture units, are one point. The square roots below would
 * blow up a last-bit difference between two machines until it reached the printed digits.
 */
const ONE_POINT = 1e-6;

/**
 * The Bezier handle of `knot` on its way to `after`. With d1 and d2 the distances to
 * `before` and `after`, and a1 and a2 their square roots:
 *
 *   knot + (d1 (after - knot) + d2 (knot - before)) / (3 a1 (a1 + a2))
 *
 * If `before` is the same point as the knot there is no direction to carry on, and the
 * handle is the knot itself.
 */
const handle = ({ before, knot, after }: Passage): Vec2 => {
  const d1 = dist(before, knot);
  const d2 = dist(knot, after);
  if (d1 < ONE_POINT) return knot;

  const a1 = Math.sqrt(d1);
  const a2 = Math.sqrt(d2);
  const direction = add(scale(sub(after, knot), d1), scale(sub(knot, before), d2));
  return add(knot, scale(direction, 1 / (3 * a1 * (a1 + a2))));
};

/** The curve starts at the first point, passes all others in order and ends where it began. */
export const closedSpline = (points: readonly Vec2[]): string => {
  const count = points.length;
  if (count < 3) throw new Error(`A closed curve needs at least 3 points, got ${count}.`);
  const at = (i: number): Vec2 => points[(i + count) % count] as Vec2;

  const curves = points.map((from, i) => {
    const to = at(i + 1);
    const leaving = handle({ before: at(i - 1), knot: from, after: to });
    // The same curve walked backwards.
    const arriving = handle({ before: at(i + 2), knot: to, after: from });
    return cubicTo(leaving, arriving, to);
  });
  return moveTo(at(0)) + curves.join('');
};
