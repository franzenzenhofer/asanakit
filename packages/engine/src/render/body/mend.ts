/** The ends of lines, where three parts that meet at one place each leave the last bit to another one, and the scraps beside a line. */
import { dist, dot, scale, sub, type Vec2 } from '../../core/vec2.js';
import { bitsOf, isInner } from './bits.js';
import type { PartId } from './part.js';
import { distanceTo, isClosed, lengthOf, type PartLines, type Strand, turnedRound } from './strand.js';
import type { Scene } from './visibility.js';

/** In line widths: an end this near to another line lies on it. */
const ON_A_LINE = 0.6;

/** In line widths: how far from each other two ends may be that are to be one line. */
const GAP = 3;

/** The cosine of the sharpest turn a line takes into such a gap. */
const ONWARD = 0.7;

/** In line widths: a shorter line that is nowhere farther than this from another one says nothing. */
const SCRAP = 3;
const BESIDE = 1.6;

/** The same for a line with a place at the edge of the body, such as a hand that looks out behind the trunk: there only what is as good as covered goes. */
const BESIDE_AT_THE_EDGE = 0.7;

/** In line widths: a shorter line does not count as one that another goes on into. */
const LINK = 1.5;

/** In line widths: the longest stub. */
const STUB = 1.5;

/** A line and where it stands among all lines. */
interface Place {
  readonly part: number;
  readonly strand: number;
}

/** From one place to another, of the length 1. */
const wayTo = (from: Vec2, to: Vec2): Vec2 => scale(sub(to, from), 1 / Math.max(dist(from, to), Number.MIN_VALUE));

/** The last point of a line, and the way it arrives there. */
const arrivalOf = ({ points }: Strand): { readonly at: Vec2; readonly way: Vec2 } => {
  const at = points.at(-1) as Vec2;
  return { at, way: wayTo(points.at(-2) as Vec2, at) };
};

const isFree = (at: Vec2, others: readonly Strand[], line: number): boolean => others.every((other) => distanceTo(at, other) > ON_A_LINE * line);

/** The end of another line that lies ahead of this one, if the line goes on there. */
const endAhead = (strand: Strand, others: readonly Strand[], line: number): Vec2 | undefined => {
  const { at, way } = arrivalOf(strand);
  const ahead = others.filter((other) => !isClosed(other)).flatMap((other) => [turnedRound(other), other])
    .filter((other) => {
      const end = arrivalOf(other);
      const across = wayTo(at, end.at);
      return dist(at, end.at) <= GAP * line && dot(way, across) > ONWARD && dot(end.way, across) < -ONWARD;
    })
    .map((other) => arrivalOf(other).at)
    .sort((a, b) => dist(at, a) - dist(at, b))[0];
  return ahead !== undefined && isFree(at, others, line) ? ahead : undefined;
};

const bridged = (strand: Strand, others: readonly Strand[], line: number): Strand => {
  const ahead = endAhead(strand, others, line);
  return ahead === undefined ? strand : { points: [...strand.points, ahead], creases: [...strand.creases, strand.creases.at(-1) === true] };
};

/** One line with both its ends seen to. */
const withEnds = (strand: Strand, others: readonly Strand[], line: number): Strand =>
  (isClosed(strand) ? strand : turnedRound(bridged(turnedRound(bridged(strand, others, line)), others, line)));

/** Whether a line goes on into another one at its end, and that is no scrap itself. */
const goesOn = (strand: Strand, others: readonly Strand[], line: number): boolean =>
  others.some((other) => lengthOf(other) >= LINK * line && [other, turnedRound(other)].some((one) => dist(arrivalOf(one).at, arrivalOf(strand).at) <= ON_A_LINE * line));

/** A short line that goes on at both ends is none: it is the heel of a hand between its two sides. */
const isScrap = (part: PartId, strand: Strand, others: readonly Strand[], scene: Scene): boolean => {
  const { line } = scene;
  if (isClosed(strand) || lengthOf(strand) >= SCRAP * line) return false;
  const beside = bitsOf(part, strand, line).every((bit) => isInner(bit, scene)) ? BESIDE : BESIDE_AT_THE_EDGE;
  return others.some((other) => lengthOf(other) >= SCRAP * line && strand.points.every((point) => distanceTo(point, other) <= beside * line))
    && ![strand, turnedRound(strand)].every((one) => goesOn(one, others, line));
};

/** A stub goes off from a line and ends nowhere: the rest of a line that something else took up, or one side of a gap too small to be seen. */
const isStub = (strand: Strand, others: readonly Strand[], line: number): boolean => {
  if (isClosed(strand) || lengthOf(strand) >= STUB * line) return false;
  const free = [strand, turnedRound(strand)].filter((one) => others.every((other) => distanceTo(arrivalOf(one).at, other) > ON_A_LINE * line));
  return free.length === 1;
};

const othersOf = (lines: readonly PartLines[], { part, strand }: Place): Strand[] =>
  lines.flatMap(({ strands }, i) => strands.filter((_, k) => i !== part || k !== strand));

/** All lines with their ends put right, and without what is too short beside another line to say anything. */
export const mended = (lines: readonly PartLines[], scene: Scene): PartLines[] => {
  const whole = lines.map(({ part, strands }, i) =>
    ({ part, strands: strands.map((strand, k) => withEnds(strand, othersOf(lines, { part: i, strand: k }), scene.line)) }));
  return whole.map(({ part, strands }, i) => ({ part, strands: strands.filter((strand, k) => {
    const others = othersOf(whole, { part: i, strand: k });
    return !isStub(strand, others, scene.line) && !isScrap(part, strand, others, scene);
  }) }));
};
