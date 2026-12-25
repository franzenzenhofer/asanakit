/**
 * The ink of a pen: the points a hand moved through in, the outline of the mark out.
 *
 * Taken from perfect-freehand 1.2.3 by Steve Ruiz, commit f56f097e0e211fffa1601b93883e4d9f9dccf122:
 * https://github.com/steveruizok/perfect-freehand/tree/v1.2.3/packages/perfect-freehand/src
 * Copyright (c) 2021 Stephen Ruiz Ltd, MIT licence: the full text is in licenses/perfect-freehand.txt of this package.
 *
 * It lives here because the shape of every bone comes out of it, and a new version of a package must not redraw them.
 * Only what our pen uses was taken: a finished stroke with round ends whose pressure follows from its speed. Tapered
 * and flat ends, measured pressure and unfinished strokes are left out. The numbers are those of the original to the
 * last bit, so the order of the arithmetic matters: do not rearrange it.
 */
import type { Vec2 } from '../../core/vec2.js';

export interface StrokeOptions {
  /** The width of the mark at full pressure. */
  readonly size: number;
  /** How much the pressure changes the width. */
  readonly thinning: number;
  /** How far apart the points of the outline are at least, as a share of `size`. */
  readonly smoothing: number;
  /** How much the line is evened out: 0 follows the points, 1 lags far behind them. */
  readonly streamline: number;
  /** From pressure to width, both 0 to 1. */
  readonly easing: (t: number) => number;
}

/** One place on the way of the pen. `vector` is the unit vector back to the place before. */
interface StrokePoint {
  readonly point: Vec2;
  readonly vector: Vec2;
  readonly distance: number;
  readonly runningLength: number;
}

/** The whole way, from the first place to the last. */
type Way = readonly [StrokePoint, ...StrokePoint[]];

/** The two edges of the mark. */
interface Edges {
  readonly left: Vec2[];
  readonly right: Vec2[];
}

/** A hair more than half a turn: some browsers draw a cap of exactly PI wrongly. */
const FIXED_PI = Math.PI + 0.0001;
const RATE_OF_PRESSURE_CHANGE = 0.275;
/** A drawn line almost always starts slow, so it starts with little pressure. */
const FIRST_PRESSURE = 0.25;
/** Points closer than this to the end of a stroke are noise. */
const END_NOISE_THRESHOLD = 3;
const MIN_RADIUS = 0.01;

const add = (a: Vec2, b: Vec2): Vec2 => [a[0] + b[0], a[1] + b[1]];
const sub = (a: Vec2, b: Vec2): Vec2 => [a[0] - b[0], a[1] - b[1]];
const mul = (a: Vec2, n: number): Vec2 => [a[0] * n, a[1] * n];
const per = (a: Vec2): Vec2 => [a[1], -a[0]];
const dot = (a: Vec2, b: Vec2): number => a[0] * b[0] + a[1] * b[1];
const lerp = (a: Vec2, b: Vec2, t: number): Vec2 => add(a, mul(sub(b, a), t));

const unit = (a: Vec2): Vec2 => {
  const length = Math.hypot(a[0], a[1]);
  return [a[0] / length, a[1] / length];
};

const rotateAround = (a: Vec2, centre: Vec2, angle: number): Vec2 => {
  const [sin, cos] = [Math.sin(angle), Math.cos(angle)];
  const [x, y] = sub(a, centre);
  return add([x * cos - y * sin, x * sin + y * cos], centre);
};

/** The steps of an arc from 0 to 1, added up: a product `i / segments` would differ in the last bit. */
const stepsOf = (segments: number): number[] => {
  const steps: number[] = [];
  for (let t = 0; t <= 1; t += 1 / segments) steps.push(t);
  return steps;
};

const CORNER_STEPS = stepsOf(13);
const START_CAP_STEPS = CORNER_STEPS.slice(1);
const END_CAP_STEPS = stepsOf(29).filter((t) => t > 0 && t < 1);

const arc = (start: Vec2, centre: Vec2, angle: number, steps: readonly number[]): Vec2[] =>
  steps.map((t) => rotateAround(start, centre, angle * t));

/** Two points alone would make a dash, so they get three more between them. */
const withPointsBetween = (points: readonly Vec2[]): readonly Vec2[] => {
  const [a, b] = points;
  if (a === undefined || b === undefined || points.length > 2) return points;
  return [a, ...[1, 2, 3, 4].map((i) => lerp(a, b, i / 4))];
};

/** The way of the pen, evened out. The places before the pen has moved by its own size are noise. */
const wayOf = (start: Vec2, rest: readonly Vec2[], { streamline, size }: StrokeOptions): Way => {
  const t = 0.15 + (1 - streamline) * 0.85;
  const following: StrokePoint[] = [];
  let previous = start;
  let runningLength = 0;
  for (const [i, target] of rest.entries()) {
    // The stroke is finished, so the ink arrives at its last point. Evened out like the others, it would stop short,
    // the way ink trails a pen that is still moving: that would be a gap at every knee and elbow.
    const isLast = i === rest.length - 1;
    const point = isLast ? target : lerp(previous, target, t);
    if (point[0] === previous[0] && point[1] === previous[1]) continue;
    const distance = Math.hypot(point[1] - previous[1], point[0] - previous[0]);
    runningLength += distance;
    if (!isLast && runningLength < size) continue;
    following.push({ point, vector: unit(sub(previous, point)), distance, runningLength });
    previous = point;
  }
  return [{ point: start, vector: following[0]?.vector ?? [0, 0], distance: 0, runningLength: 0 }, ...following];
};

const endOf = (way: Way): StrokePoint => way.at(-1) ?? way[0];

/** The faster the pen, the lighter it presses. */
const simulatePressure = (previous: number, distance: number, size: number): number => {
  const speed = Math.min(1, distance / size);
  const rate = Math.min(1, 1 - speed);
  return Math.min(1, previous + (rate - previous) * (speed * RATE_OF_PRESSURE_CHANGE));
};

/** The mean over the first places, or the mark would start fat. */
const initialPressure = (way: Way, size: number): number =>
  way.slice(0, 10).reduce((mean, { distance }) => (mean + simulatePressure(mean, distance, size)) / 2, FIRST_PRESSURE);

const radiusAt = (pressure: number, { size, thinning, easing }: StrokeOptions): number =>
  Math.max(MIN_RADIUS, size * easing(0.5 - thinning * (0.5 - pressure)));

/** Adds the point to an edge unless it is within `gap` (squared) of the one before. */
const extend = (edge: Vec2[], point: Vec2, gap: number): void => {
  const step = sub(edge.at(-1) ?? point, point);
  if (dot(step, step) > gap) edge.push(point);
};

const turnAround = ({ left, right }: Edges, point: Vec2, offset: Vec2): void => {
  left.push(...arc(sub(point, offset), point, FIXED_PI, CORNER_STEPS));
  right.push(...arc(add(point, offset), point, -FIXED_PI, CORNER_STEPS));
};

/** Where the edges are beside a place, for a radius of 1. Between two directions it is a blend of both. */
const sideways = ({ vector }: StrokePoint, next: StrokePoint | undefined): Vec2 =>
  per(next === undefined ? vector : lerp(next.vector, vector, dot(vector, next.vector)));

/** Puts a point on either side of every place, and an arc around every sharp corner. `radius` is that at the end. */
const edgesOf = (way: Way, options: StrokeOptions): Edges & { readonly radius: number } => {
  const edges: Edges = { left: [], right: [] };
  const totalLength = endOf(way).runningLength;
  let pressure = initialPressure(way, options.size);
  let previousVector = way[0].vector;
  let isAfterCorner = false;
  let radius = 0;
  for (const [i, place] of way.entries()) {
    const { point, vector } = place;
    const next = way[i + 1];
    if (next !== undefined && totalLength - place.runningLength < END_NOISE_THRESHOLD) continue;
    const pressed = simulatePressure(pressure, place.distance, options.size);
    radius = radiusAt(pressed, options);
    const turnsNext = next !== undefined && dot(vector, next.vector) < 0;
    if (turnsNext || (dot(vector, previousVector) < 0 && !isAfterCorner)) {
      turnAround(edges, point, mul(per(previousVector), radius));
      isAfterCorner ||= turnsNext;
      continue;
    }
    isAfterCorner = false;
    const offset = mul(sideways(place, next), radius);
    // The first two places and the last one always count.
    const gap = i <= 1 || next === undefined ? -1 : Math.pow(options.size * options.smoothing, 2);
    extend(edges.left, sub(point, offset), gap);
    extend(edges.right, add(point, offset), gap);
    pressure = pressed;
    previousVector = vector;
  }
  return { ...edges, radius };
};

/** The mark of a pen that did not move. */
const dotAt = (centre: Vec2, radius: number): Vec2[] => {
  const direction = unit(per(sub(centre, add(centre, [1, 1]))));
  return arc(add(centre, mul(direction, -radius)), centre, FIXED_PI * 2, START_CAP_STEPS);
};

/** The outline of the mark: along the left edge, around the end, back along the right edge and around the start. */
export const getStroke = (input: readonly Vec2[], options: StrokeOptions): Vec2[] => {
  const [start, ...rest] = withPointsBetween(input);
  if (start === undefined) return [];
  const way = wayOf(start, rest, options);
  const { left, right, radius } = edgesOf(way, options);
  if (way.length === 1) return dotAt(start, radius);
  const end = endOf(way);
  // One and a half turns, so that a sharp turn at the very end is covered too.
  const endCap = arc(add(end.point, mul(per(mul(end.vector, -1)), radius)), end.point, FIXED_PI * 3, END_CAP_STEPS);
  const startCap = arc(right[0] ?? start, start, FIXED_PI, START_CAP_STEPS);
  return [...left, ...endCap, ...right.reverse(), ...startCap];
};
