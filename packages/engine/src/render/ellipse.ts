/** An ellipse in the picture, lying at any angle. */
import { add, dot, len, scale, sub, type Vec2 } from '../core/vec2.js';
import { CLOSE, cubicTo, moveTo } from './path.js';

/** The unit circle, moved to `centre` and stretched so that its right end lies at `across` from there and its lower end at `down`. */
export interface Ellipse {
  readonly centre: Vec2;
  readonly across: Vec2;
  readonly down: Vec2;
}

/** Where a point given in the unit circle lies in the picture. */
export const placed = ({ centre, across, down }: Ellipse, [x, y]: Vec2): Vec2 => [
  centre[0] + x * across[0] + y * down[0],
  centre[1] + x * across[1] + y * down[1],
];

/** Where a point of the picture lies in the unit circle. */
export const unplaced = ({ centre, across, down }: Ellipse, point: Vec2): Vec2 => {
  const area = across[0] * down[1] - across[1] * down[0];
  const [x, y] = [point[0] - centre[0], point[1] - centre[1]];
  return [(x * down[1] - y * down[0]) / area, (y * across[0] - x * across[1]) / area];
};

/** The bare ellipse: the FILL that sits under a drawn skull. Four beziers, the circle constant. */
export const ellipsePath = (ellipse: Ellipse): string => {
  const at = (x: number, y: number): Vec2 => placed(ellipse, [x, y]);
  const k = 0.5522847498;
  return [
    moveTo(at(1, 0)),
    cubicTo(at(1, k), at(k, 1), at(0, 1)),
    cubicTo(at(-k, 1), at(-1, k), at(-1, 0)),
    cubicTo(at(-1, -k), at(-k, -1), at(0, -1)),
    cubicTo(at(k, -1), at(1, -k), at(1, 0)),
    CLOSE,
  ].join('');
};

/**
 * Where a way that ends in the middle of an ellipse comes to its outline: from `start` straight to `corner`
 * and on to the centre. A start that lies in the ellipse stays where it is.
 */
export const arrivalAt = (ellipse: Ellipse, start: Vec2, corner: Vec2): Vec2 => {
  const [from, turn] = [unplaced(ellipse, start), unplaced(ellipse, corner)];
  if (len(from) <= 1) return start;
  if (len(turn) >= 1) return placed(ellipse, scale(turn, 1 / len(turn)));

  // The first of the two points where the line from `from` to `turn` has the length 1.
  const step = sub(turn, from);
  const [a, b, c] = [dot(step, step), dot(from, step), dot(from, from) - 1];
  return placed(ellipse, add(from, scale(step, (-b - Math.sqrt(b * b - a * c)) / a)));
};
