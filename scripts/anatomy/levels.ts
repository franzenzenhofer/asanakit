/**
 * The two edges of a muscle, tenth by tenth of its way. Medians over the whole way say nothing about the shape: a muscle that is
 * right in its middle and much too narrow above the knee passes them.
 */
import type { Cells, Grid, Part } from './model.js';

/** Where our skin ends: that of the trunk at the line of the hips and at the head, that of a limb at its far joint. What a muscle has beyond it is no error. */
const SKIN: Readonly<Record<'torso' | 'limb', readonly [from: number, to: number]>> = { torso: [0, 4], limb: [-Infinity, 1] };

export const onSkin = (place: number, part: Part): number => {
  const [from, to] = SKIN[part === 'torso' ? 'torso' : 'limb'];
  return Math.min(Math.max(place, from), to);
};

/** In how many pieces the way of a muscle is looked at. */
const LEVELS = 10;

/** From where to where a muscle goes round its bone, in degrees. The second one is the greater, so it may be more than 180. */
export type Edges = readonly [from: number, to: number];

/** In degrees round the bone. */
export interface Level {
  /** The middle of this tenth of the way, in the measure of `begins`. */
  readonly at: number;
  /** Null where there is nothing of ours. */
  readonly ours: Edges | null;
  readonly model: Edges;
}

interface Run {
  readonly start: number;
  readonly length: number;
}

/** The runs of cells in a row, which has no beginning. */
const runsOf = (row: readonly boolean[]): Run[] => row.flatMap((is, start): Run[] => {
  if (!is || row[(start + row.length - 1) % row.length] === true) return [];
  const length = row.findIndex((_, i) => row[(start + i) % row.length] === false);
  return [{ start, length }];
});

/** A single cell beside the muscle is the end of a tendon or the grain of the model. */
const withoutGrains = (row: readonly boolean[]): readonly boolean[] => {
  const grains = new Set(runsOf(row).filter(({ length }) => length === 1).map(({ start }) => start));
  return row.map((is, i) => is && !grains.has(i));
};

/** All but the widest gap: two heads of one muscle with a hollow between them are as wide as both. */
const edgesOf = (row: readonly boolean[], round: number): Edges | null => {
  const [gap] = runsOf(withoutGrains(row).map((is) => !is)).sort((a, b) => b.length - a.length);
  if (gap === undefined) return null;
  const from = -180 + ((gap.start + gap.length) % row.length) * round;
  return [from, from + (row.length - gap.length) * round];
};

const median = (numbers: readonly number[]): number => [...numbers].sort((a, b) => a - b)[Math.floor((numbers.length - 1) / 2)] as number;

/** The same place on the ring, less than half a turn from another one. */
const nearTo = (angle: number, other: number): number => angle + 360 * Math.round((other - angle) / 360);

const medianEdges = (rows: Cells, round: number): Edges | null => {
  const edges = rows.flatMap((row) => edgesOf(row, round) ?? []);
  const pairs = edges.flatMap((from, i) => (i % 2 === 0 ? [[from, edges[i + 1] as number] as const] : []));
  const [first] = pairs;
  // Half the rows have to have some of it: what only comes in there is the tip.
  if (first === undefined || 2 * pairs.length < rows.length) return null;
  const moved = pairs.map(([from, to]): Edges => [nearTo(from, first[0]), nearTo(from, first[0]) + to - from]);
  return [median(moved.map(([from]) => from)), median(moved.map(([, to]) => to))];
};

/** The edges of both in each tenth of the way of the model, from `begins` to `ends`. */
export const levelsOf = (ours: Cells, model: Cells, [begins, ends]: readonly [number, number], grid: Grid): Level[] =>
  Array.from({ length: LEVELS }, (_, i) => begins + ((ends - begins) * (i + 0.5)) / LEVELS).flatMap((at): Level[] => {
    const half = (ends - begins) / LEVELS / 2;
    const isHere = (_: unknown, row: number): boolean => Math.abs(grid.first + (row + 0.5) * grid.along - at) <= half + grid.along / 2;
    const there = medianEdges(model.filter(isHere), grid.round);
    return there === null ? [] : [{ at, ours: medianEdges(ours.filter(isHere), grid.round), model: there }];
  });

const middleOf = ([from, to]: Edges): number => (from + to) / 2;

/** How far our edges lie from those of the model, in degrees: positive toward the greater angle. */
export const edgesOff = ({ ours, model }: Level): Edges | null => {
  if (ours === null) return null;
  const turns = 360 * Math.round((middleOf(model) - middleOf(ours)) / 360);
  return [ours[0] + turns - model[0], ours[1] + turns - model[1]];
};
