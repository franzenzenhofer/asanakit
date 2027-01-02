/**
 * What convex shapes leave of other convex shapes, as the lines round it: the union of some pieces without some holes.
 *
 * Every edge of every shape is cut where another shape begins or ends. An edge of a piece is a border where it lies in no other
 * piece and in no hole, an edge of a hole where it lies in a piece and in no other hole. Laid end to end, the borders are
 * closed lines: clockwise round an island, and the other way round a hole in it. So it is known what hangs together and how
 * large it is, which a pile of overlapping outlines does not tell.
 *
 * No two shapes may share an edge, or nobody could say which of them is the border. Who lays them down gives each a margin
 * of its own (`OWN_MARGIN`), far below anything that is printed.
 */
import { lerp, type Vec2 } from '../../core/vec2.js';
import { areApart, type Corners, type Outline } from './convex.js';
import { type Span, spanInWatched, spansInAny, type Watched, watched, withoutSpan } from './spans.js';

/** An edge of a hole that is a border of the region. */
export interface HoleSide {
  readonly hole: number;
  readonly edge: number;
  readonly span: Span;
}

interface Border {
  readonly from: Vec2;
  readonly to: Vec2;
  /** Null for an edge of a piece. */
  readonly side: HoleSide | null;
}

/** A closed line. Its area is positive round an island and negative round a hole. */
export interface Contour {
  readonly corners: Corners;
  readonly area: number;
  readonly sides: readonly HoleSide[];
}

const near = (shapes: readonly Outline[], { box }: Outline): Outline[] => shapes.filter((other) => !areApart(other.box, box));

/** The borders on the edges of one shape: what `spansOf` leaves of each. */
const bordersOn = ({ corners }: Outline, spansOf: (a: Vec2, b: Vec2) => readonly Span[], hole?: number): Border[] => {
  const borders: Border[] = [];
  let a = corners[corners.length - 1] as Vec2;
  corners.forEach((b, i) => {
    for (const span of spansOf(a, b)) {
      const [from, to] = [span[0] === 0 ? a : lerp(a, b, span[0]), span[1] === 1 ? b : lerp(a, b, span[1])];
      const edge = (i + corners.length - 1) % corners.length;
      borders.push(hole === undefined ? { from, to, side: null } : { from: to, to: from, side: { hole, edge, span } });
    }
    a = b;
  });
  return hole === undefined ? borders : borders.reverse();
};

const WHOLE: readonly Span[] = [[0, 1]];

/** What the others leave of an edge. The one that hides the last of it comes first for the next edge, which most often lies in it too. */
const without = (spans: readonly Span[], a: Vec2, b: Vec2, others: Watched[]): readonly Span[] => {
  let left = spans;
  for (let i = 0; i < others.length && left.length > 0; i += 1) {
    const other = others[i] as Watched;
    const inside = spanInWatched({ from: a, to: b }, other);
    if (inside === null) continue;
    left = withoutSpan(left, inside);
    if (left.length === 0 && i > 0) [others[0], others[i]] = [other, others[0] as Watched];
  }
  return left;
};

const bordersOf = (pieces: readonly Outline[], holes: readonly Outline[]): Border[] => [
  ...pieces.flatMap((piece) => {
    const others = near([...pieces.filter((other) => other !== piece).reverse(), ...holes], piece).map(watched);
    return bordersOn(piece, (a, b) => without(WHOLE, a, b, others));
  }),
  ...holes.flatMap((hole, i) => {
    const [within, others] = [near(pieces, hole).map(watched), near(holes.filter((other) => other !== hole), hole).map(watched)];
    return within.length === 0 ? [] : bordersOn(hole, (a, b) => without(spansInAny({ from: a, to: b }, within), a, b, others), i);
  }),
];

const areaOf = (corners: Corners): number => {
  let twice = 0;
  let [x0, y0] = corners.at(-1) as Vec2;
  for (const [x, y] of corners) {
    twice += x0 * y - x * y0;
    [x0, y0] = [x, y];
  }
  return twice / 2;
};

/** How far two points are apart along the two axes together: only the order counts here. */
const farApart = (a: Vec2, b: Vec2): number => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]);

/** Takes the border that begins where this one ends. Two that meet were cut by the same two lines, so the nearest one is it. */
const takeNext = (rest: Border[], { to }: Border, start: Vec2): Border | null => {
  let [best, nearest] = [-1, farApart(to, start)];
  for (let i = 0; i < rest.length && nearest > 0; i += 1) {
    const far = farApart((rest[i] as Border).from, to);
    if (far < nearest) [best, nearest] = [i, far];
  }
  return best < 0 ? null : rest.splice(best, 1)[0] as Border;
};

/** The lines round what is left of the pieces. */
export const contoursOf = (pieces: readonly Outline[], holes: readonly Outline[]): Contour[] => {
  const rest = bordersOf(pieces, holes);
  const contours: Contour[] = [];
  while (rest.length > 0) {
    const first = rest.shift() as Border;
    const line = [first];
    for (let next = takeNext(rest, first, first.from); next !== null; next = takeNext(rest, next, first.from)) line.push(next);
    const corners = line.map(({ from }) => from);
    contours.push({ corners, area: areaOf(corners), sides: line.map(({ side }) => side).filter((side) => side !== null) });
  }
  return contours;
};
