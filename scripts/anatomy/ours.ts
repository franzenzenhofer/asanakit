/** Where our muscles lie on a figure that stands at rest, in the cells and the numbers of the model. */
import { MUSCLE_IDS, type MuscleId, MUSCLES, parsePose, type Rung, solvePose, type Strip, stripsOf } from '@franzenzenhofer/asanakit-engine';
import type { Cells, Grid, Part, Place } from './model.js';

const AT_REST = solvePose(parsePose('asanakit: 4\nkind: pose\nid: rest\nname: Rest\nfigure: {}\n'));

/** Steps along a strip at which it is looked at. */
const STEPS = 80;

/** The bones between the hips and the shoulders. */
const TRUNK = ['pelvis', 'spine', 'thorax'] as const;

const sum = (numbers: readonly number[]): number => numbers.reduce((total, each) => total + each, 0);

const inDegrees = (radians: number): number => (radians * 180) / Math.PI;

const median = (numbers: readonly number[]): number => {
  const sorted = [...numbers].sort((a, b) => a - b);
  const half = sorted.length / 2;
  return ((sorted[Math.ceil(half) - 1] as number) + (sorted[Math.floor(half)] as number)) / 2;
};

const rungsOf = ({ share: [from, to], rungAt }: Strip): Rung[] =>
  Array.from({ length: STEPS + 1 }, (_, i) => rungAt(from + ((to - from) * i) / STEPS));

/** The middle and half of the width where a strip passes a place on its bone, in degrees. */
const arcAt = (rungs: readonly Rung[], along: number): { readonly middle: number; readonly half: number } | null => {
  const i = rungs.findIndex((rung, k) => k > 0 && (rung.along - along) * ((rungs[k - 1] as Rung).along - along) <= 0);
  if (i < 0) return null;
  const [a, b] = [rungs[i - 1], rungs[i]] as [Rung, Rung];
  const part = a.along === b.along ? 0 : (along - a.along) / (b.along - a.along);
  const [from, to] = [inDegrees(a.middle), inDegrees(b.middle)];
  return { middle: from + turnBetween(to, from) * part, half: inDegrees(a.half + (b.half - a.half) * part) };
};

/** How far apart two angles are, from -180 to 180 degrees. */
export const turnBetween = (to: number, from: number): number => ((((to - from + 180) % 360) + 360) % 360) - 180;

const columnsOf = ({ round }: Grid): number[] => Array.from({ length: 360 / round }, (_, i) => -180 + (i + 0.5) * round);

const cellsOf = (strips: readonly Strip[], grid: Grid): Cells => {
  const rungs = strips.map(rungsOf);
  return Array.from({ length: grid.rows }, (_, i) => {
    const arcs = rungs.map((each) => arcAt(each, grid.first + (i + 0.5) * grid.along));
    return columnsOf(grid).map((angle) => arcs.some((arc) => arc !== null && Math.abs(turnBetween(angle, arc.middle)) <= arc.half));
  });
};

const widthOf = (row: readonly boolean[]): number => row.filter(Boolean).length;

/** From where to where it is at least a quarter as wide as where it is widest. `measure_model.py` has the same rule for the model. */
const extentOf = (cells: Cells, { first, along }: Grid): Pick<Place, 'begins' | 'ends'> => {
  const widths = cells.map(widthOf);
  const isWide = (width: number): boolean => width >= Math.max(Math.max(...widths) / 4, 1);
  return { begins: first + widths.findIndex(isWide) * along, ends: first + (widths.findLastIndex(isWide) + 1) * along };
};

const middleOf = (cells: Cells, grid: Grid): number => {
  const angles = cells.flatMap((row) => columnsOf(grid).filter((_, i) => row[i])).map((angle) => (angle * Math.PI) / 180);
  return inDegrees(Math.atan2(sum(angles.map(Math.sin)), sum(angles.map(Math.cos))));
};

const degreesOf = (cells: Cells, { round }: Grid): number => {
  const widths = cells.map(widthOf).filter((width) => width > 0);
  const quarter = Math.floor(widths.length / 4);
  return median(widths.slice(quarter, widths.length - quarter)) * round;
};

const lengthOf = (part: Part): number =>
  (part === 'torso' ? sum(TRUNK.map((bone) => AT_REST.bones[bone].length)) : AT_REST.bones[part].length);

export interface OurPlace extends Place {
  readonly id: MuscleId;
  readonly part: Part;
  readonly cells: Cells;
}

const ourPlace = (id: MuscleId, strips: readonly [Strip, ...Strip[]], grid: Grid): OurPlace => {
  const part = strips[0].on;
  const isBothSides = stripsOf(MUSCLES[id], AT_REST).length === strips.length;
  // One that lies in the middle is both sides in one, and the model is measured on its left.
  const cells = cellsOf(strips, grid).map((row) => row.map((is, i) => is && !(isBothSides && i < row.length / 2)));
  const width = median(strips.flatMap((strip) => rungsOf(strip).slice(STEPS / 4, (STEPS * 3) / 4 + 1).map((rung) => rung.width)));
  return {
    id, part, cells, ...extentOf(cells, grid), middle: middleOf(cells, grid), degrees: degreesOf(cells, grid),
    width: width / lengthOf(part) / (isBothSides ? 2 : 1),
  };
};

/** Every muscle on every part of the left side that carries some of it. */
export const ourPlaces = (gridOf: (part: Part) => Grid): OurPlace[] => MUSCLE_IDS.flatMap((id) => {
  const strips = stripsOf(MUSCLES[id], AT_REST, 'left');
  return [...new Set(strips.map(({ on }) => on))].map((part) =>
    ourPlace(id, strips.filter(({ on }) => on === part) as [Strip, ...Strip[]], gridOf(part)));
});
