/**
 * What is left of a part behind others, without the crumbs.
 *
 * Where a part looks out behind another one by a hair, a rim or a splinter would be left of it, and on paper that is a
 * printing fault. So every cover comes in two sizes. The wide one decides what is worth drawing: what it leaves is drawn. The
 * narrow one says how close it is drawn: beside everything that the wide one leaves, the band between the two is filled up
 * again. A rim has nothing beyond the wide cover, so its band stays empty.
 *
 * Both sizes have the same corners, one for each direction. So the band between them is a row of small four-sided strips.
 */
import type { Bounds } from '../../core/types.js';
import { add, dist, fromPolar, lerp, scale, type Vec2 } from '../../core/vec2.js';
import { areApart, type Corners, inward, isIn, type Outline, outlineOf, sharedBy, without } from './convex.js';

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

/** A convex piece of the part behind, with what hides it. */
export interface Piece {
  readonly outline: Outline;
  readonly covers: readonly Cover[];
}

/** From one place on a line to another. */
type Span = readonly [from: number, to: number];

/** Two edges this close, in picture units, are one. Balls that meet in a joint have the same outline there. */
const SAME_EDGE = 1e-3;

const areBeside = (a: Vec2, b: Vec2, { minX, maxX, minY, maxY }: Bounds): boolean =>
  (a[0] < minX && b[0] < minX) || (a[0] > maxX && b[0] > maxX) || (a[1] < minY && b[1] < minY) || (a[1] > maxY && b[1] > maxY);

/** The stretch of the way from `a` to `b`, in shares of it, that lies in a convex shape and at least `depth` from its edge. */
const spanIn = (a: Vec2, b: Vec2, { corners, box }: Outline, depth: number): Span | null => {
  if (areBeside(a, b, box)) return null;
  let from = 0;
  let to = 1;
  for (let i = 0; i < corners.length; i += 1) {
    const p = corners[i] as Vec2;
    const q = corners[(i + 1) % corners.length] as Vec2;
    const least = depth === 0 ? 0 : depth * dist(p, q);
    const atA = inward(p, q, a) - least;
    const atB = inward(p, q, b) - least;
    if (atA < 0 && atB < 0) return null;
    if (atA < 0) from = Math.max(from, atA / (atA - atB));
    else if (atB < 0) to = Math.min(to, atA / (atA - atB));
  }
  return from < to ? [from, to] : null;
};

const cutOut = (spans: readonly Span[], hole: Span | null): readonly Span[] => {
  if (hole === null) return spans;
  return spans
    .flatMap(([from, to]): Span[] => [[from, Math.min(to, hole[0])], [Math.max(from, hole[1]), to]])
    .filter(([from, to]) => from < to);
};

/** Stretches of one line, with those that overlap made one. */
const joined = (spans: readonly Span[]): readonly Span[] =>
  spans.length < 2 ? spans : [...spans].sort((a, b) => a[0] - b[0]).reduce<readonly Span[]>((all, span) => {
    const last = all.at(-1);
    if (last === undefined || span[0] > last[1]) return [...all, span];
    return [...all.slice(0, -1), [last[0], Math.max(last[1], span[1])]];
  }, []);

/** The stretches of one edge of a wide cover beside which something of these pieces is left, in shares of it. */
const openSpans = (a: Vec2, b: Vec2, pieces: readonly Piece[]): readonly Span[] =>
  joined(pieces.flatMap(({ outline, covers }) => {
    const inPiece = spanIn(a, b, outline, 0);
    if (inPiece === null) return [];
    return covers.reduce<readonly Span[]>((left, { wide }) => cutOut(left, spanIn(a, b, wide, SAME_EDGE)), [inPiece]);
  }));

/** What of a shape lies in these pieces. Most lie in one of them as a whole. */
const within = (shape: Outline, pieces: readonly Piece[]): Corners[] =>
  pieces.some(({ outline }) => isIn(shape, outline))
    ? [shape.corners]
    : pieces.map(({ outline }) => sharedBy(shape, outline)).filter((part) => part !== null).map(({ corners }) => corners);

/** The corners of the disc that rounds the end of a strip. */
const ROUND = Array.from({ length: 12 }, (_, i) => fromPolar(i * 30, 1));

/** The open stretches of every edge of a wide cover. */
type Openings = readonly (readonly Span[])[];

const isOpenAllRound = (open: Openings): boolean => open.every((spans) => spans[0]?.[0] === 0 && spans[0][1] === 1);

/** What lies within one band of the open stretches of a wide cover: a strip along each, and a disc where one ends. */
const bandAt = (cover: Cover, open: Openings, pieces: readonly Piece[]): Corners[] => {
  const [narrow, wide] = [cover.narrow.corners, cover.wide.corners];
  const discAt = (centre: Vec2): Corners => ROUND.map((way) => add(centre, scale(way, cover.band)));
  return open.flatMap((spans, i) => {
    const next = (i + 1) % wide.length;
    const [a, b, c, d] = [wide[i] as Vec2, wide[next] as Vec2, narrow[i] as Vec2, narrow[next] as Vec2];
    return spans.flatMap(([from, to]) => {
      const [start, end] = [lerp(a, b, from), lerp(a, b, to)];
      const strip = [start, end, lerp(c, d, to), lerp(c, d, from)];
      return [strip, ...(from > 0 ? [discAt(start)] : []), ...(to < 1 ? [discAt(end)] : [])].flatMap((shape) => within(outlineOf(shape), pieces));
    });
  });
};

/** The pieces a cover comes near, each with only those other covers that come near it too. The rest changes nothing at its edge. */
const nearTo = (cover: Cover, pieces: readonly Piece[]): Piece[] => {
  const isNear = ({ box }: Outline): boolean => !areApart(box, cover.wide.box);
  return pieces
    .filter(({ outline, covers }) => isNear(outline) && covers.includes(cover))
    .map(({ outline, covers }) => ({ outline, covers: covers.filter((other) => other !== cover && isNear(other.wide)) }));
};

/** The covers that hide something of these pieces. */
const hidingIn = (pieces: readonly Piece[]): Set<Cover> => {
  const found = new Set<Cover>();
  for (const { outline, covers } of pieces) {
    for (const cover of covers) if (!found.has(cover) && sharedBy(outline, cover.hiding) !== null) found.add(cover);
  }
  return found;
};

/** The outlines to fill for what is left of a part, or null if nothing hides any of it. */
export const remainderOf = (pieces: readonly Piece[]): Corners[] | null => {
  const hiding = hidingIn(pieces);
  if (hiding.size === 0) return null;
  const hidden = pieces.map(({ outline, covers }): Piece => ({ outline, covers: covers.filter((cover) => hiding.has(cover)) }));
  const holes = new Map<Cover, Outline>();
  const bands = [...hiding].flatMap((cover) => {
    const near = nearTo(cover, hidden);
    const open = cover.wide.corners.map((a, i, all) => openSpans(a, all[(i + 1) % all.length] as Vec2, near));
    // Something is left all round it, so the narrow one can be cut out at once.
    const isOpen = isOpenAllRound(open);
    holes.set(cover, isOpen ? cover.narrow : cover.wide);
    return isOpen ? [] : bandAt(cover, open, near);
  });
  return [...hidden.flatMap(({ outline, covers }) => without(outline, covers.map((cover) => holes.get(cover) as Outline))), ...bands];
};
