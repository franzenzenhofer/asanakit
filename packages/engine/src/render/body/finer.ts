/**
 * More cross sections for a trunk that is filled. A back drawn from section to section is a row of straight pieces, and at the size of a
 * printed page each of their corners is seen. So one more lies between every two, on the smooth curve through the two and their neighbours:
 * the four-point rule (https://en.wikipedia.org/wiki/Catmull%E2%80%93Rom_spline at its middle), (-a + 9 b + 9 c - d) / 16.
 */
import { add, scale, sub, type Vec2 } from '../../core/vec2.js';
import type { Oval } from './hull.js';

type Four<T> = readonly [before: T, from: T, to: T, after: T];

const middleOf = ([a, b, c, d]: Four<Vec2>): Vec2 => scale(sub(scale(add(b, c), 9), add(a, d)), 1 / 16);

/** The point that goes on from `to` in a straight line: a curve has no neighbour at its ends. */
const onward = (from: Oval, to: Oval): Oval => {
  const past = (a: Vec2, b: Vec2): Vec2 => sub(scale(b, 2), a);
  const axis = (i: 0 | 1 | 2): Vec2 => past(from.halfAxes[i], to.halfAxes[i]);
  return { centre: past(from.centre, to.centre), halfAxes: [axis(0), axis(1), axis(2)] };
};

const between = (four: Four<Oval>): Oval => {
  const axis = (i: 0 | 1 | 2): Vec2 => middleOf(four.map(({ halfAxes }) => halfAxes[i]) as unknown as Four<Vec2>);
  return { centre: middleOf(four.map(({ centre }) => centre) as unknown as Four<Vec2>), halfAxes: [axis(0), axis(1), axis(2)] };
};

/** The ovals halfway from each one of a curve to the next. */
export const halfwayOvals = (curve: readonly Oval[]): Oval[] => curve.slice(1).map((to, i) => {
  const from = curve[i] as Oval;
  return between([curve[i - 1] ?? onward(to, from), from, to, curve[i + 2] ?? onward(from, to)]);
});
