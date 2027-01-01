/**
 * Lines of the outline, put together from the stretches of it that are seen: joined where they go on into each other,
 * without the ends that are too short to say anything.
 */
import { dist, dot, lerp, sub, type Vec2 } from '../../core/vec2.js';
import type { PartId } from './part.js';

/** A line through points. Of every piece between two points it says whether it lies over a part its own one is joined to. */
export interface Strand {
  readonly points: readonly Vec2[];
  readonly creases: readonly boolean[];
}

/** The lines of one part. */
export interface PartLines {
  readonly part: PartId;
  readonly strands: readonly Strand[];
}

export const lengthOf = ({ points }: Pick<Strand, 'points'>): number =>
  points.reduce((sum, point, i) => (i === 0 ? 0 : sum + dist(points[i - 1] as Vec2, point)), 0);

export const turnedRound = ({ points, creases }: Strand): Strand => ({ points: [...points].reverse(), creases: [...creases].reverse() });

const startOf = ({ points }: Strand): Vec2 => points[0] as Vec2;
const endOf = ({ points }: Strand): Vec2 => points.at(-1) as Vec2;

export const isClosed = (strand: Strand): boolean => strand.points.length > 2 && dist(startOf(strand), endOf(strand)) === 0;

/** From a place to the nearest place on a line. */
export const distanceTo = (place: Vec2, { points }: Pick<Strand, 'points'>): number => {
  let nearest = Infinity;
  for (let i = 1; i < points.length; i += 1) {
    const [a, b] = [points[i - 1] as Vec2, points[i] as Vec2];
    const way = sub(b, a);
    const share = dot(sub(place, a), way) / Math.max(dot(way, way), Number.MIN_VALUE);
    nearest = Math.min(nearest, dist(place, lerp(a, b, Math.min(Math.max(share, 0), 1))));
  }
  return nearest;
};

const linked = (a: Strand, b: Strand): Strand => ({
  points: [...a.points, ...b.points],
  creases: [...a.creases, a.creases.at(-1) === true && b.creases[0] === true, ...b.creases],
});

/** A line that comes back to its beginning is a ring. */
const closedUp = (line: Strand, within: number): Strand =>
  line.points.length > 3 && !isClosed(line) && dist(startOf(line), endOf(line)) <= within
    ? { points: [...line.points, startOf(line)], creases: [...line.creases, false] } : line;

/** Where among the lines the one is that begins nearest to this place, or -1 if none begins within this distance. */
const beginningAt = (place: Vec2, lines: readonly Strand[], within: number): number => {
  let [nearest, best] = [-1, within];
  lines.forEach((line, i) => {
    const distance = dist(place, startOf(line));
    if (distance <= best) [nearest, best] = [i, distance];
  });
  return nearest;
};

/** Every outline runs clockwise, so the end of one stretch always meets the beginning of another. */
export const joined = (strands: readonly Strand[], within: number): Strand[] => {
  const open = [...strands];
  const lines: Strand[] = [];
  while (open.length > 0) {
    let line = open.shift() as Strand;
    for (let next = beginningAt(endOf(line), open, within); next >= 0; next = beginningAt(endOf(line), open, within)) {
      line = linked(line, open.splice(next, 1)[0] as Strand);
    }
    // It may have been begun in its middle: then it ends where a finished line begins.
    const rest = beginningAt(endOf(line), lines, within);
    if (rest >= 0) lines[rest] = linked(line, lines[rest] as Strand);
    else lines.push(line);
  }
  return lines.map((line) => closedUp(line, within));
};

/** Without a crease at its beginning that is shorter than `least`. */
const trimmedStart = (strand: Strand, least: number): Strand => {
  const first = strand.creases.indexOf(false);
  const end = first < 0 ? strand.creases.length : first;
  if (end === 0 || lengthOf({ points: strand.points.slice(0, end + 1) }) >= least) return strand;
  return { points: strand.points.slice(end), creases: strand.creases.slice(end) };
};

/** A line that runs on into the next part of a limb by less than `least` is a hook and not a crease. A ring has no end. */
export const withoutHooks = (strand: Strand, least: number): Strand =>
  isClosed(strand) ? strand : turnedRound(trimmedStart(turnedRound(trimmedStart(strand, least)), least));

/** The first part of a line, up to this length along it, and the rest. */
export const cutAt = ({ points }: Pick<Strand, 'points'>, length: number): readonly [Vec2[], Vec2[]] => {
  let before = 0;
  for (let i = 1; i < points.length; i += 1) {
    const [a, b] = [points[i - 1] as Vec2, points[i] as Vec2];
    const step = dist(a, b);
    if (before + step >= length && step > 0) {
      const at = lerp(a, b, (length - before) / step);
      return [[...points.slice(0, i), at], [at, ...points.slice(i)]];
    }
    before += step;
  }
  return [[...points], [points.at(-1) as Vec2]];
};
