/**
 * Lines that end nowhere. One free end is the way this style draws a fold, such as an armpit or a groin: the line runs into the body and stops.
 * It says something as long as it is straight. Where it turns round before it stops, as the round end of a knee behind an arm does, it is a
 * hook, and where it has no beginning either it is a dash. The edge of the body, a hand and a foot are never loose.
 */
import { dist, dot, sub, type Vec2 } from '../../core/vec2.js';
import { type Bit, bitsOf, isInner } from './bits.js';
import type { PartId } from './part.js';
import { distanceTo, isClosed, lengthOf, type PartLines, type Strand, turnedRound } from './strand.js';
import type { Scene } from './visibility.js';

/** In line widths: how finely a line is looked at, how near to another line it ends at that one, how near it lies on it, and how near a turn still closes at it. */
const STEP = 0.5;
const AT_A_LINE = 1;
const ON_A_LINE = 0.6;
const CLOSES_AT = 1.5;

/** In line widths: as far from its end a line is asked for a turn, and as far back the last of it is straightened. */
const LAST = 4.5;
const ONWARD = 2;

/** In line widths: a tick is so short that the body stays closed without it, even at its edge. A longer turn than the other is the edge of a part. */
const TICK = 1.2;
const LONGEST_HOOK = 11;

/**
 * The cosines of 50, 25 and 40 degrees: from the first turn on a free end is a hook, up to the second a line is straight, and one that turns by
 * the third at a single place has a corner there.
 */
const HOOK = 0.64;
const STRAIGHT = 0.906;
const CORNER = 0.766;

/**
 * In line widths: the longest stub, which goes off from another line, and the longest dash, which lies there by itself. A longer stub of a limb
 * is one of its two sides, and without it an arm in front of the trunk would be open. The trunk has no such sides.
 */
const STUB = 5;
const STUB_OF_TRUNK = 7;
const DASH = 16;

/** In line widths: what is left of a line without its hook says nothing if it is shorter, unless it is the corner between two others. */
const LEAST_LEFT = 5;

/** In line widths: a shorter line is a dot, and nothing ends at a dot. */
const DOT = 1.5;

/** In line widths: where the outlines of two parts take turns, the line makes steps to the side that nobody sees. They are no corners. */
const STEP_ASIDE = 0.15;

const HAND_OR_FOOT = /^(?:hand|foot)/;
const UPPER_ARM = /^upperArm/;

const TIPS: Readonly<Partial<Record<PartId, PartId>>> = { forearmL: 'handL', forearmR: 'handR', shinL: 'footL', shinR: 'footR' };

interface Around {
  readonly part: PartId;
  readonly others: readonly Strand[];
  /** The lines of the hand or the foot that this part holds. */
  readonly tip: readonly Strand[];
  /** The lines of all hands and feet. */
  readonly tips: readonly Strand[];
  readonly scene: Scene;
}

const isFree = (at: Vec2, { others, scene }: Around, within = AT_A_LINE): boolean => others.every((other) => distanceTo(at, other) > within * scene.line);

/** Whether the last of these pieces has another direction than one of those up to this length before it. */
const turnsAtEnd = (bits: readonly Bit[], within: number, most: number): boolean => {
  const last = bits.at(-1) as Bit;
  let way = 0;
  for (let i = bits.length - 2; i >= 0 && way < within; i -= 1) {
    const bit = bits[i] as Bit;
    if (dot(bit.way, last.way) < most) return true;
    way += dist(bit.from, bit.to);
  }
  return false;
};

const turnedBit = ({ from, to, way, ...rest }: Bit): Bit => ({ ...rest, from: to, to: from, way: [-way[0], -way[1]] });

/** How much of the end of a line has been taken away: how many pieces, how long they are, and how much of that was no hook any more. */
interface Taken {
  readonly pieces: number;
  readonly length: number;
  readonly straightened: number;
}

/** What is taken away with one more piece, or null if the line is good as it is now. */
const takenOn = (bits: readonly Bit[], { pieces, length, straightened }: Taken, line: number): Taken | null => {
  const rest = bits.slice(0, bits.length - pieces);
  const [last, next] = [rest.at(-1) as Bit, bits[rest.length]];
  // Behind a corner the hook is over: what comes then is a line of its own, and may have a corner at its other end. A tick is no hook yet.
  const isPastCorner = next !== undefined && length > TICK * line && dot(last.way, next.way) < CORNER;
  const isHook = straightened === 0 && !isPastCorner && turnsAtEnd(rest, LAST * line, HOOK);
  const isBent = !isPastCorner && straightened < ONWARD * line && turnsAtEnd(rest, ONWARD * line, STRAIGHT);
  const step = dist(last.from, last.to);
  return isHook || isBent ? { pieces: pieces + 1, length: length + step, straightened: isHook ? 0 : straightened + step } : null;
};

/** How many pieces at the end of a line are its hook: back to where it is straight, where another line meets it, or where the body ends. */
const hookAtEnd = (bits: readonly Bit[], around: Around, isInBody: (bit: Bit) => boolean): number => {
  const { line } = around.scene;
  if (bits.length < 2 || !isFree((bits.at(-1) as Bit).to, around, CLOSES_AT) || !turnsAtEnd(bits, LAST * line, HOOK)) return 0;
  let taken: Taken = { pieces: 0, length: 0, straightened: 0 };
  while (taken.pieces < bits.length - 1) {
    const bit = bits[bits.length - 1 - taken.pieces] as Bit;
    const next = takenOn(bits, taken, line);
    if (next === null || !isFree(bit.from, around, ON_A_LINE) || (next.length > TICK * line && !isInBody(bit))) break;
    taken = next;
  }
  return taken.length > LONGEST_HOOK * line ? 0 : taken.pieces;
};

/** The pieces of a line without its smallest steps. */
const withoutSteps = (bits: readonly Bit[], line: number): readonly Bit[] => {
  const kept = bits.filter(({ from, to }) => dist(from, to) > STEP_ASIDE * line);
  return kept.map((bit, i) => ({ ...bit, to: kept[i + 1]?.from ?? (bits.at(-1) as Bit).to }));
};

/** The line without a hook at either end. On which side of it the body ends is told from the way it runs, so that is asked of the line as it is. */
const withoutHooksOf = (strand: Strand, around: Around): Strand => {
  const bits = withoutSteps(bitsOf(around.part, strand, STEP * around.scene.line), around.scene.line);
  const end = hookAtEnd(bits, around, (bit) => isInner(bit, around.scene));
  const begun = bits.slice(0, bits.length - end);
  const start = hookAtEnd([...begun].reverse().map(turnedBit), around, (bit) => isInner(turnedBit(bit), around.scene));
  const kept = begun.slice(start);
  return start + end === 0 ? strand
    : { points: [(kept[0] as Bit).from, ...kept.map(({ to }) => to)], creases: kept.map(({ isCrease }) => isCrease) };
};

/** Whether a line begins where another one ends, and keeps its way: the two are one line in two parts of a limb. */
const carriesOn = ({ points: [from, next] }: Strand, { others, scene }: Around): boolean => {
  const way = sub(next as Vec2, from as Vec2);
  return others.filter((other) => !isClosed(other)).flatMap((other) => [other, turnedRound(other)]).some(({ points }) => {
    const [before, end] = points.slice(-2) as [Vec2, Vec2];
    const arriving = sub(end, before);
    return dist(end, from as Vec2) <= AT_A_LINE * scene.line && dot(arriving, way) > STRAIGHT * Math.sqrt(dot(arriving, arriving) * dot(way, way));
  });
};

const meetsAnEnd = ({ points }: Strand, others: readonly Strand[], line: number): boolean =>
  [points[0], points.at(-1)].some((end) => others.some((other) => !isClosed(other)
    && [other.points[0], other.points.at(-1)].some((place) => dist(place as Vec2, end as Vec2) <= AT_A_LINE * line)));

/** Whether the line of a hand or a foot, which stays as it is, would end nowhere without this one. */
const holdsATip = (strand: Strand, { others, tips, scene }: Around): boolean =>
  tips.some((other) => !isClosed(other) && [other.points[0], other.points.at(-1)].some((end) =>
    distanceTo(end as Vec2, strand) <= AT_A_LINE * scene.line
    && others.every((third) => third === other || distanceTo(end as Vec2, third) > AT_A_LINE * scene.line)));

/** A dot in the middle of the body that joins nothing only makes the line thicker at which it lies. */
const isDot = (strand: Strand, { others, scene }: Around): boolean => lengthOf(strand) <= DOT * scene.line && !meetsAnEnd(strand, others, scene.line);

const isStubOrDash = (strand: Strand, around: Around): boolean => {
  const { part, scene } = around;
  const ends = [strand.points[0], strand.points.at(-1)].filter((end) => isFree(end as Vec2, around)).length;
  // Between two arms the side of the trunk has no line to end at.
  if (ends === 0 || (ends === 2 && part === 'torso')) return false;
  const stub = part === 'torso' ? STUB_OF_TRUNK : STUB;
  // Two lines that meet are the fold of an elbow or a knee, and no dash. An upper arm often lies all over the trunk, and still it has two sides.
  const isAlone = ends === 2 && !UPPER_ARM.test(part) && !meetsAnEnd(strand, around.others, scene.line);
  return lengthOf(strand) < (isAlone ? DASH : stub) * scene.line
    && ![strand, turnedRound(strand)].some((one) => carriesOn(one, around));
};

/** Whether nothing would be missing without this line: it lies inside the body, is short, and ends nowhere. */
const isLoose = (strand: Strand, around: Around): boolean => {
  const { part, scene } = around;
  return (isDot(strand, around) || isStubOrDash(strand, around))
    && !meetsAnEnd(strand, around.tip, scene.line)
    && !holdsATip(strand, around)
    && bitsOf(part, strand, STEP * scene.line).every((bit) => isInner(bit, scene));
};

/** A line as it stays, or nothing. */
const tidied = (strand: Strand, around: Around): readonly Strand[] => {
  const { line } = around.scene;
  const left = withoutHooksOf(strand, around);
  if (left === strand) return isLoose(strand, around) ? [] : [strand];
  // A long side of a thigh that only its knee holds: the knee is no hook then.
  if (lengthOf(left) > LONGEST_HOOK * line && isLoose(left, around)) return [strand];
  const isCrumb = lengthOf(left) < LEAST_LEFT * line && !meetsAnEnd(left, around.others, line);
  return isCrumb || isLoose(left, around) ? [] : [left];
};

/** Whether a dot joins the ends of two lines. Then it is no dot, but the piece that closes them. */
const isLink = ({ points }: Strand, long: readonly Strand[], line: number): boolean => {
  const joined = [points[0], points.at(-1)].map((end) => long.filter((other) => distanceTo(end as Vec2, other) <= AT_A_LINE * line));
  return joined.every((lines) => lines.length > 0) && new Set(joined.flat()).size > 1;
};

/** All lines without hooks, stubs and dashes. `head` is the line round the head, which is drawn by another pen. */
export const withoutLooseEnds = (lines: readonly PartLines[], head: readonly Strand[], scene: Scene): PartLines[] => {
  const drawn = [...lines.flatMap(({ strands }) => strands), ...head];
  const long = drawn.filter((strand) => lengthOf(strand) > DOT * scene.line);
  const all = drawn.filter((strand) => lengthOf(strand) > DOT * scene.line || isLink(strand, long, scene.line));
  const tips = lines.filter(({ part }) => HAND_OR_FOOT.test(part)).flatMap(({ strands }) => strands);
  return lines.map(({ part, strands }) => {
    if (HAND_OR_FOOT.test(part)) return { part, strands };
    const tip = lines.find((other) => other.part === TIPS[part])?.strands ?? [];
    return { part, strands: strands.flatMap((strand) => {
      if (isClosed(strand)) return [strand];
      const around: Around = { part, others: all.filter((other) => other !== strand), tip, tips, scene };
      return tidied(strand, around);
    }) };
  });
};
