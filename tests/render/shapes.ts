/** The parts of a picture as shapes, read from its paths as they are printed: what is filled, and what two of them share. */
import { pathContours, type Point, turnsRound } from './path-points.js';

interface Box {
  readonly left: number;
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
}

/** An outline with the box round it, which tells for most places at once that they are outside. */
export interface Contour {
  readonly points: readonly Point[];
  readonly box: Box;
}
export type Contours = readonly Contour[];
/** The parts of a picture from the farthest to the nearest, each with its outlines. */
export type Paths = ReadonlyMap<string, Contours>;

const boundsOf = (points: readonly Point[]): Box => {
  let [left, top, right, bottom] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const [x, y] of points) [left, top, right, bottom] = [Math.min(left, x), Math.min(top, y), Math.max(right, x), Math.max(bottom, y)];
  return { left, top, right, bottom };
};

export const boxOf = (shape: Contours): Box => boundsOf(shape.flatMap(({ box }): Point[] => [[box.left, box.top], [box.right, box.bottom]]));

const isIn = (box: Box, [x, y]: Point): boolean => x > box.left && x < box.right && y > box.top && y < box.bottom;

export const isFilled = (shape: Contours, place: Point): boolean => {
  let turns = 0;
  for (const { box, points } of shape) if (isIn(box, place)) turns += turnsRound(points, place);
  return turns !== 0;
};

export const pathsIn = (svg: string): Paths =>
  new Map([...svg.matchAll(/<path data-(?:bone|part)="(\w+)"[^>]* d="([^"]*)"/g)].map(([, part = '', d = '']) => [part, pathContours(d).filter((points) => points.length > 0).map((points) => ({ points, box: boundsOf(points) }))]));

/** Where the edges of a shape cross a level line, and which way they go there. */
interface Crossing {
  readonly box: Box;
  readonly x: number;
  readonly turn: 1 | -1;
}

const crossingsAt = (shape: Contours, y: number): Crossing[] => {
  const crossings: Crossing[] = [];
  for (const { box, points } of shape) {
    if (y <= box.top || y >= box.bottom) continue;
    let from = points.at(-1) as Point;
    for (const to of points) {
      const [[ax, ay], [bx, by]] = [from, to];
      if (ay <= y !== by <= y) crossings.push({ box, x: ax + ((y - ay) / (by - ay)) * (bx - ax), turn: by > ay ? 1 : -1 });
      from = to;
    }
  }
  return crossings;
};

/** `isFilled` for a place on the line of these crossings. */
const isFilledBetween = (crossings: readonly Crossing[], x: number): boolean => {
  let turns = 0;
  for (const { box, x: at, turn } of crossings) if (at > x && x > box.left && x < box.right) turns += turn;
  return turns !== 0;
};

/** Places that lie in both shapes, a step from each other. Row by row, because the edges that a row crosses are the same for all its places. */
export const sharedPlaces = (a: Contours, b: Contours, step: number): Point[] => {
  const [own, other] = [boxOf(a), boxOf(b)];
  const [left, top] = [Math.max(own.left, other.left), Math.max(own.top, other.top)];
  const [across, down] = [Math.min(own.right, other.right) - left, Math.min(own.bottom, other.bottom) - top];
  if (across <= 0 || down <= 0) return [];
  const columns = Array.from({ length: Math.ceil(across / step) }, (_, column) => left + (column + 0.5) * step);
  return Array.from({ length: Math.ceil(down / step) }, (_, row) => top + (row + 0.5) * step).flatMap((y) => {
    const [inA, inB] = [crossingsAt(a, y), crossingsAt(b, y)];
    return columns.filter((x) => isFilledBetween(inA, x) && isFilledBetween(inB, x)).map((x): Point => [x, y]);
  });
};
