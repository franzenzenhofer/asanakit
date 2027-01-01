/**
 * The lines of an outlined body. Every part has an outline in the picture, and of each the stretches that are seen are drawn,
 * from the exact place where they come out from behind something to where they go behind something else.
 */
import { lerp, type Vec2 } from '../../core/vec2.js';
import { areApart } from './convex.js';
import { roundedCrotch } from './crotch.js';
import { withoutCrowds } from './crowd.js';
import { withoutLooseEnds } from './loose-ends.js';
import { mended } from './mend.js';
import type { BodyPart, PartPiece } from './part.js';
import { type Span, spanInside, withoutSpan } from './spans.js';
import { distanceTo, isClosed, joined, lengthOf, type PartLines, type Strand, withoutHooks } from './strand.js';
import { coversOf, type Edge, type Scene, type Seen, seenOf } from './visibility.js';

/** In statures. Two pieces of one part that share an edge have it at the same place up to this. */
const SAME_EDGE = 1e-5;

/** In statures: the ends of two stretches this near to each other are one place. */
const SAME_PLACE = 0.0025;

/** The shortest line, and the shortest crease at the end of a line, in line widths. */
const LEAST_LINE = 0.6;
const LEAST_CREASE = 4;

/** The shortest crease that is a line of its own, because something hides where it comes from. A shorter one is a scratch. */
const LEAST_LOOSE_CREASE = 8;

/** Another piece of the same part, and its place among them. */
type Sibling = readonly [piece: PartPiece, index: number];

/** The stretches of an edge of one piece that no other piece of its part covers. Of an edge that two share, one keeps it. */
const onOutside = (edge: Edge, index: number, siblings: readonly Sibling[], unit: number): readonly Span[] => {
  let spans: readonly Span[] = [[0, 1]];
  for (const [piece, other] of siblings) {
    const inside = spanInside(edge, piece, (other < index ? 1 : -1) * SAME_EDGE * unit);
    if (inside !== null) spans = withoutSpan(spans, inside);
    if (spans.length === 0) break;
  }
  return spans;
};

/** A stretch of an edge, cut where it begins or ends to lie over a part it is joined to. */
const cutAtCreases = ([from, to]: Span, creases: readonly Span[]): (readonly [end: number, isCrease: boolean])[] => {
  if (creases.length === 0) return [[to, false]];
  const ends = [...new Set([to, ...creases.flat().filter((at) => at > from && at < to)])].sort((a, b) => a - b);
  return ends.map((end, i) => {
    const middle = ((ends[i - 1] ?? from) + end) / 2;
    return [end, creases.some(([a, b]) => middle > a && middle < b)];
  });
};

/** Lines that are being drawn: the last one goes on as long as the edges that are seen do. */
interface Walk {
  readonly strands: { readonly points: Vec2[]; readonly creases: boolean[] }[];
  isGoingOn: boolean;
}

const walkAlong = (walk: Walk, { from, to }: Edge, { visible, creases }: Seen): void => {
  let isGoingOn = false;
  for (const span of visible) {
    if (!walk.isGoingOn || span[0] > 0) walk.strands.push({ points: [lerp(from, to, span[0])], creases: [] });
    for (const [end, isCrease] of cutAtCreases(span, creases)) {
      walk.strands.at(-1)?.points.push(lerp(from, to, end));
      walk.strands.at(-1)?.creases.push(isCrease);
    }
    isGoingOn = span[1] === 1;
  }
  walk.isGoingOn = isGoingOn;
};

const NOTHING: Seen = { visible: [], creases: [] };

/** The stretches of one piece of a part that are seen. */
const strandsOn = (part: BodyPart, index: number, scene: Scene): readonly Strand[] => {
  const piece = part.pieces[index] as PartPiece;
  const covers = coversOf(part, piece, scene);
  const siblings = part.pieces.flatMap((other, i): Sibling[] => (i === index || areApart(piece.box, other.box) ? [] : [[other, i]]));
  const walk: Walk = { strands: [], isGoingOn: false };
  piece.corners.forEach((from, i, corners) => {
    const next = (i + 1) % corners.length;
    const edge: Edge = { from, to: corners[next] as Vec2, depths: [piece.depths[i] as number, piece.depths[next] as number] };
    const outside = onOutside(edge, index, siblings, scene.unit);
    walkAlong(walk, edge, outside.length === 0 ? NOTHING : seenOf(edge, part, { covers, outside, scene }));
  });
  return walk.strands;
};

const saysSomething = (strand: Strand, line: number): boolean => {
  const least = strand.creases.every(Boolean) ? LEAST_LOOSE_CREASE : LEAST_LINE;
  return strand.points.length > 1 && lengthOf(strand) >= least * line;
};

const linesOf = (part: BodyPart, scene: Scene): PartLines => {
  const stretches = part.pieces.flatMap((_, index) => strandsOn(part, index, scene));
  const strands = joined(stretches, SAME_PLACE * scene.unit)
    .map((strand) => withoutHooks(strand, LEAST_CREASE * scene.line))
    .filter((strand) => saysSomething(strand, scene.line));
  return { part: part.id, strands };
};

/** A short line that begins and ends nowhere, in line widths: a heel that looks out of the lap, and nothing else of its foot. */
const LEAST_ALONE = 6;
const ALONE = 1.5;

const isAlone = (strand: Strand, others: readonly Strand[], line: number): boolean =>
  !isClosed(strand) && lengthOf(strand) < LEAST_ALONE * line
  && [strand.points[0], strand.points.at(-1)].every((end) =>
    others.every((other) => other === strand || distanceTo(end as Vec2, other) > ALONE * line));

const withoutScraps = (lines: readonly PartLines[], head: readonly Strand[], line: number): PartLines[] => {
  const all = [...lines.flatMap(({ strands }) => strands), ...head];
  return lines.map(({ part, strands }) => ({ part, strands: strands.filter((strand) => !isAlone(strand, all, line)) }));
};

const ringOf = (part: BodyPart): Strand[] =>
  part.pieces.map(({ corners }) => ({ points: [...corners, corners[0] as Vec2], creases: corners.map(() => false) }));

/** The lines of all parts but the head, which is drawn by another pen. */
export const contourLines = (scene: Scene): PartLines[] => {
  const { parts, line } = scene;
  const isHead = ({ id }: BodyPart): boolean => id === 'head';
  const lines = roundedCrotch(parts.filter((part) => !isHead(part)).map((part) => linesOf(part, scene)), scene);
  const head = parts.filter(isHead).flatMap(ringOf);
  return withoutLooseEnds(withoutScraps(mended(withoutCrowds(lines, scene), scene, head), head, line), head, scene);
};
