/** The parts of a picture as shapes, read from its paths as they are printed: what is filled, and what two of them share. */
import { pathContours, type Point, windingAt } from './path-points.js';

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

export const isFilled = (shape: Contours, place: Point): boolean =>
  windingAt(shape.filter(({ box }) => isIn(box, place)).map(({ points }) => points), place) !== 0;

export const pathsIn = (svg: string): Paths =>
  new Map([...svg.matchAll(/<path data-(?:bone|part)="(\w+)"[^>]* d="([^"]*)"/g)].map(([, part = '', d = '']) => [part, pathContours(d).filter((points) => points.length > 0).map((points) => ({ points, box: boundsOf(points) }))]));

/** Places that lie in both shapes, a step from each other. */
export const sharedPlaces = (a: Contours, b: Contours, step: number): Point[] => {
  const [own, other] = [boxOf(a), boxOf(b)];
  const [left, top] = [Math.max(own.left, other.left), Math.max(own.top, other.top)];
  const [across, down] = [Math.min(own.right, other.right) - left, Math.min(own.bottom, other.bottom) - top];
  if (across <= 0 || down <= 0) return [];
  const places = Array.from({ length: Math.ceil(down / step) }, (_, row) =>
    Array.from({ length: Math.ceil(across / step) }, (__, column): Point => [left + (column + 0.5) * step, top + (row + 0.5) * step])).flat();
  return places.filter((place) => isFilled(a, place) && isFilled(b, place));
};
