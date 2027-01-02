/**
 * What is left of a part behind others: its islands, without the rims.
 *
 * Where a part looks out behind another one by a hair, a rim or a splinter would be left of it, and on paper that is a
 * printing fault. So every cover comes in two sizes. The wide one decides what is worth drawing: what it leaves is drawn. The
 * narrow one says how close it is drawn: beside everything that the wide one leaves, the band between the two is filled up
 * again. A rim has nothing beyond the wide cover, so its band stays empty.
 *
 * Both sizes have the same corners, one for each direction. So the band between them is a row of small four-sided strips.
 */
import { add, dist, fromPolar, lerp, scale, type Vec2 } from '../../core/vec2.js';
import { areApart, type Corners, isIn, isSharing, type Outline, outlineOf, sharedBy } from './convex.js';
import { type Contour, contoursOf, type HoleSide } from './region.js';

export interface Cover {
  /** The part in front and the gap round it. */
  readonly narrow: Outline;
  /** The same shape, farther out all round by what is too narrow to be drawn. */
  readonly wide: Outline;
  /** How far. */
  readonly band: number;
  /** What has to lie over a part before this cover counts for it: `narrow`, but at a joint only what is past the joint. */
  readonly hiding: Outline;
}

/** A piece of a part that hangs together. */
export interface Island {
  /** The line round it. */
  readonly shore: Outline;
  /** How much of the picture it fills, its bands not counted. */
  readonly area: number;
  /** How long its shore is. Of two islands with one area the thinner one has the longer shore. */
  readonly length: number;
  /** The outlines to fill for it. */
  readonly outlines: readonly Corners[];
}

/** What of a shape lies in these pieces. Most lie in one of them as a whole. */
const within = (shape: Outline, pieces: readonly Outline[]): Corners[] =>
  pieces.some((piece) => isIn(shape, piece))
    ? [shape.corners]
    : pieces.map((piece) => sharedBy(shape, piece)).filter((part) => part !== null).map(({ corners }) => corners);

/** The corners of the disc that rounds the end of a strip. */
const ROUND = Array.from({ length: 12 }, (_, i) => fromPolar(i * 30, 1));

/** What lies within one band of a side of a wide cover that is open: a strip along it, and a disc where it ends. */
const bandAt = ({ narrow, wide, band }: Cover, { edge, span: [from, to] }: HoleSide): Corners[] => {
  const next = (edge + 1) % wide.corners.length;
  const [a, b, c, d] = [wide.corners[edge], wide.corners[next], narrow.corners[edge], narrow.corners[next]] as [Vec2, Vec2, Vec2, Vec2];
  const discAt = (centre: Vec2): Corners => ROUND.map((way) => add(centre, scale(way, band)));
  const [start, end] = [lerp(a, b, from), lerp(a, b, to)];
  const strip = [start, end, lerp(c, d, to), lerp(c, d, from)];
  return [strip, ...(from > 0 ? [discAt(start)] : []), ...(to < 1 ? [discAt(end)] : [])];
};

/** The cover that lies in the island as a whole, if this line runs round one: then its narrow size can be left out at once. */
const wholeCover = ({ sides, corners }: Contour, covers: readonly Cover[]): Cover | null => {
  const [first] = sides;
  if (first === undefined || sides.length !== corners.length || sides.some(({ hole }) => hole !== first.hole)) return null;
  return covers[first.hole] as Cover;
};

const holds = ({ corners }: Outline, [x, y]: Vec2): boolean => {
  let isInside = false;
  let [x0, y0] = corners.at(-1) as Vec2;
  for (const [x1, y1] of corners) {
    if (y0 <= y !== y1 <= y && x0 + ((y - y0) / (y1 - y0)) * (x1 - x0) > x) isInside = !isInside;
    [x0, y0] = [x1, y1];
  }
  return isInside;
};

/** Whether a corner of one of two lines lies inside the other one. */
export const overlap = (a: Outline, b: Outline): boolean =>
  !areApart(a.box, b.box) && (a.corners.some((corner) => holds(b, corner)) || b.corners.some((corner) => holds(a, corner)));

const islandOf = (shore: Contour, holes: readonly Contour[], covers: readonly Cover[], pieces: readonly Outline[]): Island => {
  const bands = [shore, ...holes].filter((line) => wholeCover(line, covers) === null).flatMap(({ sides }) =>
    sides.flatMap((side) => bandAt(covers[side.hole] as Cover, side).flatMap((shape) => within(outlineOf(shape), pieces))));
  const lines = holes.map((hole) => wholeCover(hole, covers)?.narrow.corners.toReversed() ?? hole.corners);
  return {
    shore: outlineOf(shore.corners),
    area: holes.reduce((sum, { area }) => sum + area, shore.area),
    length: shore.corners.reduce((sum, corner, i, all) => sum + dist(corner, all[(i + 1) % all.length] as Vec2), 0),
    outlines: [shore.corners, ...lines, ...bands],
  };
};

const islandsIn = (contours: readonly Contour[], covers: readonly Cover[], pieces: readonly Outline[]): Island[] => {
  const holes = contours.filter(({ area }) => area < 0);
  return contours.filter(({ area }) => area > 0).map((shore) => {
    const line = outlineOf(shore.corners);
    return islandOf(shore, holes.filter(({ corners }) => holds(line, corners[0] as Vec2)), covers, pieces);
  });
};

/** The trunk has more pieces than all other parts together, and it is asked for beside each of its limbs. */
const knownWholes = new WeakMap<readonly Outline[], Island[]>();

/** The islands of a part that nothing hides: most are one. */
export const wholeIslands = (pieces: readonly Outline[]): readonly Island[] => {
  const known = knownWholes.get(pieces);
  if (known !== undefined) return known;
  const islands = islandsIn(contoursOf(pieces, []), [], pieces);
  knownWholes.set(pieces, islands);
  return islands;
};

/** What the covers leave of a part, given as convex pieces, or null if none of them hides any of it. */
export const remainderOf = (pieces: readonly Outline[], covers: readonly Cover[]): Island[] | null => {
  const hiding = covers.filter((cover) => pieces.some((piece) => isSharing(piece, cover.hiding)));
  if (hiding.length === 0) return null;
  if (pieces.every((piece) => hiding.some(({ wide }) => isIn(piece, wide)))) return [];
  return islandsIn(contoursOf(pieces, hiding.map(({ wide }) => wide)), hiding, pieces);
};
