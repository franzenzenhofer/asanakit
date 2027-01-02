/**
 * What comes forward where a scrap is left out.
 *
 * A limb that looks out in two places may be drawn in one of them only, because the other piece is a scrap. The parts behind it keep
 * clear of it there too, and that would be a hole in them with nothing in it. So what lies behind the scrap is drawn as if
 * the limb were not there.
 */
import { dist, lerp, type Vec2 } from '../../core/vec2.js';
import { areApart, type Corners, type Outline, outlineOf } from './convex.js';
import { hullAt } from './hull.js';
import { discOf, type OutlinesAt } from './parts.js';
import { type Island, overlap as meet } from './remainder.js';
import { joined, overlap, type Span, spansInAny, watched, withoutSpan } from './spans.js';

/** One convex shape round all that lies in an outline, and as far beyond it as `room`. */
export const shapeAround = ({ corners }: Outline, room: number): OutlinesAt =>
  hullAt(corners.map((centre) => discOf({ centre, radius: room })));

type Edge = readonly [Vec2, Vec2];

const edgesOf = (corners: Corners): Edge[] => corners.map((from, i) => [from, corners[(i + 1) % corners.length] as Vec2]);

/** The shares of each of these edges that lie in a part. */
const insidesOf = (edges: readonly Edge[], part: readonly Outline[]): (readonly Span[])[] => {
  const { box } = outlineOf(edges.map(([from]) => from));
  const pieces = part.filter((piece) => !areApart(piece.box, box)).map(watched);
  return edges.map(([from, to]) => spansInAny({ from, to }, pieces));
};

/** Three sizes of one shape, corner by corner: one inside of it, its own, and one that has room for a gap and something beside it. */
export type Sizes = readonly [inner: Corners, own: Corners, outer: Corners];

/** How long a rim has to be to be one, and how far it goes on past its ends, in units of the picture. */
interface RimLengths {
  readonly least: number;
  readonly more: number;
}

/** The share of `more` by which each place of a rim reaches into the next one. */
const OVER = 0.05;

/**
 * Where a part looks out beside a shape, and not as far as the larger size of it: the places between the smallest and the largest size
 * there. A part that only crosses the shape looks out for a short way on each side, and that is no rim.
 */
export const rimsBeside = ([inner, own, outer]: Sizes, part: readonly Outline[], { least, more }: RimLengths): Outline[] => {
  const [insides, edges, outsides] = [edgesOf(inner), edgesOf(own), edgesOf(outer)];
  const ends = outsides.reduce<number[]>((all, [from, to]) => [...all, (all.at(-1) as number) + dist(from, to)], [0]);
  const wayOf = (i: number): Span => [ends[i] as number, ends[i + 1] as number];
  const along = (i: number, share: number): number => lerp([wayOf(i)[0], 0], [wayOf(i)[1], 0], share)[0];
  const [near, far] = [insidesOf(edges, part), insidesOf(outsides, part)];
  const narrow = near.flatMap((spans, i) =>
    (far[i] as readonly Span[]).reduce(withoutSpan, spans).map(([a, b]): Span => [along(i, a), along(i, b)]));
  const rims = joined(joined(narrow).map(([a, b]): Span => [a - more, b + more])).filter(([a, b]) => b - a >= least + 2 * more);
  return outsides.flatMap(([from, to], i) => rims.flatMap((rim) => {
    const [way, [a, b]] = [wayOf(i), insides[i] as Edge];
    const both = overlap(rim, way);
    if (both === null) return [];
    // Two places that go on from each other lie over each other a little, or a hair would decide whether they meet.
    const [first, last] = [both[0] - OVER * more, both[1] + OVER * more].map((at) => (at - way[0]) / (way[1] - way[0])) as [number, number];
    return [outlineOf([lerp(from, to, first), lerp(from, to, last), lerp(a, b, last), lerp(a, b, first)])];
  }));
};

/** Only what goes on from something that is drawn: alone it would be a scrap itself. */
export const goingOn = (found: readonly Island[], drawn: readonly Island[]): Island[] =>
  found.filter(({ shore }) => drawn.some((island) => meet(island.shore, shore)));
