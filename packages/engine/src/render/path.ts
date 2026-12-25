/**
 * The commands of an SVG path, as text: https://www.w3.org/TR/SVG2/paths.html
 *
 * A path is its commands joined together. Every number of a path is written here,
 * so callers hand over exact coordinates and never round.
 */
import type { Vec2 } from '../core/vec2.js';
import { numText } from './svg.js';

/** From here on JavaScript prints a number with an exponent. */
const TOO_LARGE = 1e21;

/** One number of a path. A bad one stops the drawing here: a viewer would silently drop the rest of the path. */
const written = (command: string, value: number): string => {
  if (!(Math.abs(value) < TOO_LARGE)) throw new Error(`Path command "${command}" cannot hold the number ${value}.`);
  return numText(value);
};

/** A picture holds some thousand of these, so the text grows in place and no list is made for it. */
const commandOf = (command: string, numbers: readonly number[]): string => {
  let text = command;
  for (let i = 0; i < numbers.length; i += 1) text += (i === 0 ? '' : ',') + written(command, numbers[i] as number);
  return text;
};

export const moveTo = (to: Vec2): string => commandOf('M', to);

export const lineTo = (to: Vec2): string => commandOf('L', to);

export const quadraticTo = (control: Vec2, to: Vec2): string => commandOf('Q', [...control, ...to]);

/** `leaving` shapes the start of the curve, `arriving` its end. */
export const cubicTo = (leaving: Vec2, arriving: Vec2, to: Vec2): string =>
  commandOf('C', [...leaving, ...arriving, ...to]);

/** Which of the four circular arcs between two points is meant, as seen in the picture. */
export interface CircleArc {
  readonly radius: number;
  readonly turn: 'clockwise' | 'counterclockwise';
  /** The part of the circle that is drawn: less than half of it, or more. */
  readonly part: 'small' | 'large';
}

export const arcTo = ({ radius, turn, part }: CircleArc, to: Vec2): string =>
  commandOf('A', [radius, radius, 0, part === 'large' ? 1 : 0, turn === 'clockwise' ? 1 : 0, ...to]);

export const CLOSE = 'Z';

/** Straight lines through all points, left open. */
export const polyline = (points: readonly Vec2[]): string =>
  points.reduce((text, [x, y], i) => {
    const command = i === 0 ? 'M' : 'L';
    return `${text}${command}${written(command, x)},${written(command, y)}`;
  }, '');
