/**
 * Where the pen is lifted. When one line of the figure runs in front of another, a teacher stops the line behind a little
 * before the crossing and goes on a little after it, and everybody sees which one is in front.
 *
 * The line itself is interrupted. Nothing is laid over it, so the gap is a real one on every ground: on white, on a
 * coloured page and in a picture without a background.
 *
 * A figure with many gaps looks broken. So the line stays whole where a gap would show nothing or tear it apart:
 *  - where the two lines meet at a small angle, or two lines cross it side by side, because the gap would be long,
 *  - where they touch in space, or the one in front ends or turns at the other, like a hand on a knee,
 *  - beside the end of a limb and beside a bend, because the short piece left over would hang in the air.
 * All of this is measured along the limb and not along the bone, so a straight arm is one line, elbow or not.
 *
 * It is decided with the pen of the style. A very small picture is drawn with a thicker one, because a line has to be seen,
 * and it is still the same figure: its gaps are at the same crossings, and the thicker line only takes more away beside them.
 */
import type { BoneId } from '../core/types.js';
import { dot, len, scale, sub, type Vec2 } from '../core/vec2.js';

/** A bone as the line it is in the picture. */
export interface BoneLine {
  readonly from: Vec2;
  readonly to: Vec2;
  /** How near its two ends are to the camera, in picture units like everything here. */
  readonly depths: readonly [number, number];
}

/** From one length along a line to another. */
export type Gap = readonly [from: number, to: number];

/** What a style says about it, in picture units. */
export interface Pen {
  /** The width of a line of the style as it is on the paper. It decides where there is a gap. */
  readonly width: number;
  /** The width of the lines that are drawn. It is another one if somebody changed the pen of the style. */
  readonly drawn: number;
  /** The paper to be seen on either side of the line in front. */
  readonly gap: number;
}

/** Every limb and the trunk, each from its root to its tip. The neck begins where the shoulders do, so it is one of its own. */
const LIMBS: readonly (readonly BoneId[])[] = [
  ['pelvis', 'spine', 'thorax'],
  ['neck'],
  ['clavicleL', 'upperArmL', 'forearmL', 'handL'],
  ['clavicleR', 'upperArmR', 'forearmR', 'handR'],
  ['hipL', 'thighL', 'shinL', 'footL'],
  ['hipR', 'thighR', 'shinR', 'footR'],
];

/**
 * The longest gap, from the middle of one round end to that of the other, in line widths. The smaller the angle between two
 * lines, the longer the gap: with the paper that the styles leave this is reached at about 40 degrees.
 */
const LONGEST = 5;

/** The cosine of the largest turn, about 35 degrees, at which two bones still are one line. */
const STRAIGHT = 0.82;

/** The shortest piece of a line that still is one, and how far a line has to go on behind a crossing, in line widths. */
const PIECE = 2;

/** Lines nearer to each other in space than this many line widths touch. */
const TOUCHING = 0.8;

/** A gap as the pen of the style makes it, and as the pen that is used would like to have it. */
interface Lift {
  readonly gap: Gap;
  readonly wanted: Gap;
}

/** One bone on its limb. */
interface Part extends BoneLine {
  readonly bone: BoneId;
  readonly limb: Limb;
  /** Its place in the limb. */
  readonly index: number;
  /** From the root of the limb to where it begins. */
  readonly start: number;
  readonly length: number;
  readonly along: Vec2;
}

interface Limb {
  readonly parts: Part[];
  /** The two ends and every bend, as lengths from the root. */
  readonly firm: number[];
  readonly lifts: Lift[];
}

type Lines = ReadonlyMap<BoneId, BoneLine>;

const limbOf = (bones: readonly BoneId[], lines: Lines): Limb => {
  const limb: Limb = { parts: [], firm: [0], lifts: [] };
  let start = 0;
  for (const bone of bones) {
    const line = lines.get(bone);
    if (line === undefined) continue;
    const way = sub(line.to, line.from);
    const length = len(way);
    const along: Vec2 = length === 0 ? [0, 0] : scale(way, 1 / length);
    const before = limb.parts.at(-1);
    if (before !== undefined && dot(before.along, along) < STRAIGHT) limb.firm.push(start);
    limb.parts.push({ ...line, bone, limb, index: limb.parts.length, start, length, along });
    start += length;
  }
  limb.firm.push(start);
  return limb;
};

/** Where two bones cross in the picture, as lengths from the roots of their limbs. */
interface Crossing {
  readonly at: readonly [number, number];
  readonly sine: number;
  /** How much nearer the first one is to the camera there. */
  readonly ahead: number;
}

const depthAt = ({ depths: [from, to], length }: Part, at: number): number => from + ((to - from) * at) / length;

const crossingOf = (a: Part, b: Part): Crossing | null => {
  const sine = a.along[0] * b.along[1] - a.along[1] * b.along[0];
  if (sine === 0) return null;
  const [x, y] = sub(b.from, a.from);
  const onA = (x * b.along[1] - y * b.along[0]) / sine;
  const onB = (x * a.along[1] - y * a.along[0]) / sine;
  if (onA < 0 || onA > a.length || onB < 0 || onB > b.length) return null;
  return { at: [a.start + onA, b.start + onB], sine: Math.abs(sine), ahead: depthAt(a, onA) - depthAt(b, onB) };
};

/** Neighbours meet at their joint. That is no crossing. */
const areNeighbours = (a: Part, b: Part): boolean => a.limb === b.limb && Math.abs(a.index - b.index) < 2;

const isClearOf = (firm: readonly number[], [from, to]: Gap, piece: number): boolean =>
  firm.every((place) => place <= from - piece || place >= to + piece);

/**
 * Whether a limb runs past this place. A tip that is just over a line only touches it. A bend that lies on a line may turn
 * back there, and then the last digit would say whether the two cross, so a crossing has to be off it by half a line.
 */
const runsPast = ({ firm }: Limb, at: number, width: number): boolean =>
  at >= PIECE * width && at <= (firm.at(-1) as number) - PIECE * width && firm.every((place) => Math.abs(place - at) >= width / 2);

/** Lifts the pen on the one of two bones that is behind, if there is something to show and room for it. */
const liftAt = (a: Part, b: Part, { width, drawn, gap }: Pen): void => {
  const crossing = areNeighbours(a, b) ? null : crossingOf(a, b);
  if (crossing === null || Math.abs(crossing.ahead) < TOUCHING * width) return;
  const isFirstInFront = crossing.ahead > 0;
  const [front, back] = isFirstInFront ? [a, b] : [b, a];
  const [over, under] = isFirstInFront ? crossing.at : [crossing.at[1], crossing.at[0]];
  // Half of the line in front, the paper, and the round end of the line behind.
  const around = (line: number): Gap => [under - (line + gap) / crossing.sine, under + (line + gap) / crossing.sine];
  const lift: Lift = { gap: around(width), wanted: around(drawn) };
  if (runsPast(front.limb, over, width) && isClearOf(back.limb.firm, lift.gap, PIECE * width)) back.limb.lifts.push(lift);
};

const both = (a: Gap, b: Gap): Gap => [Math.min(a[0], b[0]), Math.max(a[1], b[1])];

/** Two gaps with less than a piece between them are one. */
const fused = (lifts: readonly Lift[], piece: number): Lift[] => {
  const all: Lift[] = [];
  for (const lift of [...lifts].sort((a, b) => a.gap[0] - b.gap[0])) {
    const last = all.at(-1);
    if (last === undefined || lift.gap[0] - last.gap[1] >= piece) all.push(lift);
    else all[all.length - 1] = { gap: both(last.gap, lift.gap), wanted: both(last.wanted, lift.wanted) };
  }
  return all;
};

/** The part of a gap that falls on this bone, or none. What would be left at a joint is less than the round end there. */
const onBone = ({ start, length }: Part, { gap, wanted }: Lift, width: number): Lift[] => {
  const [first, last] = [gap[0] - start, gap[1] - start];
  const [isAtStart, isAtEnd] = [first < width / 2, last > length - width / 2];
  if (last < width / 2 || first > length - width / 2) return [];
  const [from, to] = [isAtStart ? 0 : first, isAtEnd ? length : last];
  return [{ gap: [from, to], wanted: [isAtStart ? 0 : wanted[0] - start, isAtEnd ? length : wanted[1] - start] }];
};

/** The share of a piece that a thicker line may take away at one end. It may do so at both, and a piece has to be left. */
const TAKEN = 1 / 3;

/** The gaps of one bone for the pen that is used. */
const widened = (lifts: readonly Lift[], length: number): Gap[] =>
  lifts.map(({ gap: [from, to], wanted }, i) => {
    const before = from - (lifts[i - 1]?.gap[1] ?? 0);
    const after = (lifts[i + 1]?.gap[0] ?? length) - to;
    return [Math.max(wanted[0], from - before * TAKEN), Math.min(wanted[1], to + after * TAKEN)];
  });

/** Whether a gap leaves nothing of this bone, so that a part of the body would be missing. */
const swallows = ([from, to]: Gap, { start, length }: Part, width: number): boolean =>
  from < start + width / 2 && to > start + length - width / 2;

/** For every bone the lengths along its line at which the pen is lifted. A bone that is drawn in one go is not in it. */
export const gapsOf = (lines: Lines, pen: Pen): ReadonlyMap<BoneId, readonly Gap[]> => {
  const limbs = LIMBS.map((bones) => limbOf(bones, lines));
  const parts = limbs.flatMap((limb) => limb.parts);
  parts.forEach((a, i) => parts.slice(i + 1).forEach((b) => liftAt(a, b, pen)));

  const found = new Map<BoneId, Gap[]>();
  for (const { lifts, parts: own } of limbs) {
    if (lifts.length === 0) continue;
    const all = fused(lifts, PIECE * pen.width).filter(
      ({ gap }) => gap[1] - gap[0] <= LONGEST * pen.width && !own.some((part) => swallows(gap, part, pen.width)),
    );
    for (const part of own) {
      const mine = all.flatMap((lift) => onBone(part, lift, pen.width));
      if (mine.length > 0) found.set(part.bone, widened(mine, part.length));
    }
  }
  return found;
};
