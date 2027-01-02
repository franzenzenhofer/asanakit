/**
 * What lies between ellipsoids, as the camera sees it: the outline of a rubber band round all of them.
 *
 * Laid into the picture, an ellipsoid reaches this far in the direction u (a vector of length 1):
 *
 *   reach(u) = centre . u + |(a . u, b . u, c . u)|      with a, b, c its half axes in the picture
 *
 * and there it touches the band in one point. This is the support function of a convex shape
 * (https://en.wikipedia.org/wiki/Support_function). In every direction the band touches the ellipsoid that reaches
 * farthest, so one walk round all directions gives the outline. No angle of an ellipse is needed, and an ellipsoid seen
 * from its end is nothing special.
 */
import { snap } from '../../core/snap.js';
import { add, dot, len, scale, type Vec2 } from '../../core/vec2.js';
import { CLOSE, lineTo, moveTo, quadraticTo } from '../path.js';

/** An ellipsoid laid into the picture: its centre and its three half axes. */
export interface Oval {
  readonly centre: Vec2;
  readonly halfAxes: readonly [Vec2, Vec2, Vec2];
}

/** Where the band lies in one direction. */
interface Touch {
  readonly oval: Oval;
  readonly direction: Vec2;
  readonly reach: number;
}

/** Ovals that reach equally far, up to this many picture units, do so on every machine: then the first one counts. */
const SAME_REACH = 1e-9;

/** How far an oval reaches in a direction. */
const reachOf = ({ centre, halfAxes: [a, b, c] }: Oval, direction: Vec2): number => {
  const [onA, onB, onC] = [dot(a, direction), dot(b, direction), dot(c, direction)];
  return dot(centre, direction) + Math.sqrt(onA ** 2 + onB ** 2 + onC ** 2);
};

/** This is asked some thousand times for one trunk, so it makes nothing but the answer. */
const farthest = (ovals: readonly Oval[], direction: Vec2): Touch => {
  let oval = ovals[0] as Oval;
  let reach = reachOf(oval, direction);
  for (let i = 1; i < ovals.length; i += 1) {
    const other = ovals[i] as Oval;
    const its = reachOf(other, direction);
    if (its > reach + SAME_REACH) [oval, reach] = [other, its];
  }
  return { oval, direction, reach };
};

const pointOf = ({ oval: { centre, halfAxes }, direction, reach }: Touch, margin: number): Vec2 => {
  const size = reach - dot(centre, direction);
  // A flat oval seen from its edge, or one without any size, does not reach out of its centre.
  if (size === 0) return add(centre, scale(direction, margin));
  let [x, y] = centre;
  for (const half of halfAxes) {
    const share = dot(half, direction) / size;
    x += half[0] * share;
    y += half[1] * share;
  }
  return [x + direction[0] * margin, y + direction[1] * margin];
};

/** Two directions with a smaller sine between them are one direction. */
const ONE_DIRECTION = 1e-6;

/** Along one oval. The control point is where the two lines cross that touch the oval in the two directions. */
const along = (from: Touch, to: Touch): string => {
  const [[ax, ay], [bx, by]] = [from.direction, to.direction];
  const sine = ax * by - ay * bx;
  const end = pointOf(to, 0);
  if (Math.abs(sine) < ONE_DIRECTION) return lineTo(end);
  const [a, b] = [from.reach, to.reach];
  return quadraticTo([(a * by - b * ay) / sine, (b * ax - a * bx) / sine], end);
};

/** Halvings of a step between two directions, until nothing is left of it that could be printed. */
const HALVINGS = 30;

const halfway = (a: Vec2, b: Vec2): Vec2 => {
  const sum = add(a, b);
  return scale(sum, 1 / len(sum));
};

/** The last direction in which the band still touches the oval of `from`, and the first in which it does not. */
const leavingOf = (ovals: readonly Oval[], from: Touch, to: Touch): readonly [Touch, Touch] => {
  let [last, first] = [from, to];
  for (let i = 0; i < HALVINGS; i += 1) {
    const middle = farthest(ovals, halfway(last.direction, first.direction));
    if (middle.oval === from.oval) last = middle;
    else first = middle;
  }
  return [last, first];
};

/** From one direction to the next: round one oval, or round it, straight over to another one and on from there. */
const wayTo = (ovals: readonly Oval[], from: Touch, to: Touch): string => {
  if (from.oval === to.oval) return along(from, to);
  const [last, first] = leavingOf(ovals, from, to);
  return along(from, last) + lineTo(pointOf(first, 0)) + wayTo(ovals, first, to);
};

/** With 16 directions the curves miss a true ellipse as flat as the hips by less than a third of a percent. */
const STEPS = 16;

/** The sine may differ between machines in its last bit. This is coarser than that, and finer than any picture. */
const DIRECTION_STEPS = 1e12;

const directionAt = (turns: number): Vec2 => {
  const angle = turns * 2 * Math.PI;
  return [snap(Math.cos(angle), DIRECTION_STEPS), snap(Math.sin(angle), DIRECTION_STEPS)];
};

/**
 * The directions of the walk, clockwise in the picture. They begin half a step beside the axes: straight up and straight
 * across, the two sides of a figure often reach equally far.
 */
const DIRECTIONS: readonly Vec2[] = Array.from({ length: STEPS }, (_, i) => directionAt((i + 0.5) / STEPS));

/** The outline of the ovals and everything between them. */
export const hullPath = (ovals: readonly Oval[]): string => {
  const touches = DIRECTIONS.map((direction) => farthest(ovals, direction));
  const at = (i: number): Touch => touches[i % STEPS] as Touch;
  return moveTo(pointOf(at(0), 0)) + touches.map((from, i) => wayTo(ovals, from, at(i + 1))).join('') + CLOSE;
};

/** Directions of the outline as corners. With 24 a back and a head are visibly made of straight pieces at the size of a printed page. */
const CORNERS = 48;

const CORNER_DIRECTIONS: readonly Vec2[] = Array.from({ length: CORNERS }, (_, i) => directionAt((i + 0.5) / CORNERS));

/**
 * The same outline as `hullPath`, as corners clockwise in the picture: one for each margin, by which it is moved outward, or
 * inward if it is negative. All of them come from one walk, also those that are asked for later.
 */
export const hullAt = (ovals: readonly Oval[]): ((margins: readonly number[]) => Vec2[][]) => {
  let touches: readonly Touch[] | null = null;
  return (margins) => {
    const walked = (touches ??= CORNER_DIRECTIONS.map((direction) => farthest(ovals, direction)));
    return margins.map((margin) => walked.map((touch) => pointOf(touch, margin)));
  };
};

/** The same for shapes that are asked for once. */
export const hullOutlines = (ovals: readonly Oval[], margins: readonly number[]): Vec2[][] => hullAt(ovals)(margins);
