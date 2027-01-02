/**
 * Which of two parts of the body lies in front of the other one.
 *
 * It is asked once for two parts and not for every point, where their picture overlaps: a hand that rests on a knee sinks into it
 * a little, and point by point its line would end in the middle of the knee. So the line of the part behind always ends at
 * the line of the part in front. Only at the joint in which two parts are one body does their skin decide (`visibility.ts`).
 */
import type { BoneId } from '../../core/types.js';
import { dist, lerp, type Vec2 } from '../../core/vec2.js';
import type { RenderContext } from '../context.js';
import { headDepth, trunkDepth } from '../depths.js';
import { areApart, sharedBy } from './convex.js';
import { isHandOrFoot } from './hands-feet.js';
import { type BodyPart, type Joint, middlesOfPiece, type PartId, type PartPiece } from './part.js';
import type { Passage } from './round.js';
import { spanInside } from './spans.js';
import { lengthOf } from './strand.js';

/** More than 0 if the first part is in front of the second, less if it is behind, 0 if they never lie over each other. */
export type Precedence = (a: BodyPart, b: BodyPart) => number;

/** In statures. An arm that hangs beside the trunk is as deep as the trunk, and it is drawn over it from the front and from the back. */
const LIMB_OVER_TRUNK = 0.012;

/** Parts nearer to each other than this, in statures, are equally far away: see `paint-order.ts`. */
const SAME_DEPTH = 1e-5;

/** How many places along the edge of a shape are asked about, and how far on the way from the middle to each. */
const PLACES_ASKED = 7;
const WAYS = [0.5, 0.9] as const;

/** In statures: a hand or a foot is no deeper than this. */
const TIP_DEPTH = 0.04;

export const jointOfPair = (a: BodyPart, b: BodyPart): Joint | null => {
  if (a.joint?.parent === b.id) return a.joint;
  return b.joint?.parent === a.id ? b.joint : null;
};

export const distanceFrom = ({ at }: Joint, x: number, y: number): number => Math.sqrt((x - at[0]) ** 2 + (y - at[1]) ** 2);

/** Places all over a shape: on the way from its middle to places that lie evenly along its edge. */
const placesIn = (corners: readonly Vec2[]): Vec2[] => {
  if (corners.length === 0) return [];
  const middle = corners.reduce<Vec2>(([sumX, sumY], [x, y]) => [sumX + x / corners.length, sumY + y / corners.length], [0, 0]);
  const ring = [...corners, corners[0] as Vec2];
  const step = lengthOf({ points: ring }) / PLACES_ASKED;
  const places: Vec2[] = [];
  let left = step / 2;
  ring.slice(1).forEach((to, i) => {
    const from = ring[i] as Vec2;
    const length = dist(from, to);
    for (; left <= length && length > 0; left += step) places.push(lerp(from, to, left / length));
    left -= length;
  });
  return places.flatMap((place) => WAYS.map((share) => lerp(middle, place, share)));
};

/** Every piece that the line of sight goes through at a place, the nearest first. */
const passagesAt = (pieces: readonly PartPiece[], x: number, y: number): Passage[] => {
  const all: Passage[] = [];
  for (const { box, passageAt } of pieces) {
    if (x < box.minX || x > box.maxX || y < box.minY || y > box.maxY) continue;
    const passage = passageAt(x, y);
    if (passage !== null) all.push(passage);
  }
  return all.length < 2 ? all : all.sort((a, b) => b[0] - a[0]);
};

/**
 * How deep a part is at a place, in the middle of it. A trunk that is folded lies there in two layers with air between them,
 * and the one that the camera sees counts. Null where the part is not.
 */
const depthAt = (pieces: readonly PartPiece[], x: number, y: number): number | null => {
  const all = passagesAt(pieces, x, y);
  const first = all[0];
  if (first === undefined) return null;
  let far = first[1];
  for (const passage of all) if (passage !== first && passage[0] >= far) far = Math.min(far, passage[1]);
  return (first[0] + far) / 2;
};

/** What is known so far of the places where two parts overlap: by how much the first is in front of the second there, all together. */
interface Lead {
  readonly sum: number;
  readonly places: number;
}

/** Two parts where they may overlap. */
interface Pair {
  /** The pieces of each that are near a piece of the other. */
  readonly first: readonly PartPiece[];
  readonly second: readonly PartPiece[];
  readonly joint: Joint | null;
  /** In picture units, added to the lead at every place. */
  readonly bias: number;
}

/** By how much the first part is in front of the second at a place, or null where they are one body or do not overlap. */
const leadAt = ({ first, second, joint, bias }: Pair, [x, y]: Vec2): number | null => {
  if (joint !== null && distanceFrom(joint, x, y) <= joint.reach) return null;
  const depth = depthAt(first, x, y);
  const its = depth === null ? null : depthAt(second, x, y);
  return depth === null || its === null ? null : depth - its + bias;
};

/** How far and how near these pieces can be in the middle. */
const reachInDepth = (pieces: readonly PartPiece[]): readonly [far: number, near: number] => {
  const middles = pieces.map(middlesOfPiece);
  return [Math.min(...middles.map(([far]) => far)), Math.max(...middles.map(([, near]) => near))];
};

/** No two pieces have more places in common than this. */
const MOST_PLACES = (PLACES_ASKED + 1) * WAYS.length;

/**
 * Most parts are so clearly in front of each other that a few places tell it: then no place that is still to come, as near or as
 * far as the two parts reach, could turn the average round or bring it under `enough`. This is the least that the average will be.
 */
const settled = ({ sum, places }: Lead, left: number, [least, most]: readonly [number, number], enough: number): number | null => {
  if (places === 0) return null;
  const atLeast = Math.min(sum, ((sum + left * least) * places) / (places + left)) / places;
  if (atLeast > enough) return atLeast;
  const atMost = Math.max(sum, ((sum + left * most) * places) / (places + left)) / places;
  return atMost < -enough ? atMost : null;
};

const byName = (a: BodyPart, b: BodyPart): number => (a.id > b.id ? 1 : -1);

const nearTo = (pieces: readonly PartPiece[], others: readonly PartPiece[]): PartPiece[] =>
  pieces.filter((piece) => others.some((other) => !areApart(piece.box, other.box)));

/** The average of the lead in picture units, or as much of it as is more than `enough`. Null if the two never overlap. */
const averageLead = (pair: Pair, enough: number): number | null => {
  const { first, second, bias } = pair;
  const meeting = first.flatMap((own) => second.filter((other) => !areApart(own.box, other.box)).map((other) => [own, other] as const));
  const [[far, near], [itsFar, itsNear]] = [reachInDepth(first), reachInDepth(second)];
  const range = [far - itsNear + bias, near - itsFar + bias] as const;
  let [sum, places, left] = [0, 0, meeting.length * MOST_PLACES];
  for (const [own, other] of meeting) {
    left -= MOST_PLACES;
    const shared = placesIn(sharedBy(own, other)?.corners ?? []);
    for (const [i, place] of shared.entries()) {
      const lead = leadAt(pair, place);
      if (lead === null) continue;
      [sum, places] = [sum + lead, places + 1];
      const known = settled({ sum, places }, left + shared.length - i - 1, range, enough);
      if (known !== null) return known;
    }
  }
  return places === 0 ? null : sum / places;
};

const isTip = ({ id }: BodyPart): boolean => isHandOrFoot(id as BoneId);

/** By how much the first is in front, in statures. Of a clear lead it says only as much as anybody asks: more than `SAME_DEPTH`, and for a hand or a foot more than `TIP_DEPTH`. */
const measuredLead = (a: BodyPart, b: BodyPart, unit: number): number => {
  const first = nearTo(a.pieces, b.pieces);
  if (first.length === 0) return 0;
  const bias = ((b.id === 'torso' ? LIMB_OVER_TRUNK : 0) - (a.id === 'torso' ? LIMB_OVER_TRUNK : 0)) * unit;
  const enough = (isTip(a) || isTip(b) ? TIP_DEPTH : SAME_DEPTH) * (1 + SAME_DEPTH) * unit;
  const lead = averageLead({ first, second: nearTo(b.pieces, a.pieces), joint: jointOfPair(a, b), bias }, enough);
  if (lead === null) return 0;
  return Math.abs(lead / unit) < SAME_DEPTH ? byName(a, b) : lead / unit;
};

/** The segment that a hand or a foot is joined to. */
const limbOf = (tip: BodyPart, parts: readonly BodyPart[]): BodyPart | undefined =>
  isTip(tip) ? parts.find(({ id }) => id === tip.joint?.parent) : undefined;

/**
 * A hand that lies on something is as deep as what it lies on, and then its limb says on which side it is. Otherwise the line of
 * a forearm behind the back would end, and that of its hand begin in the middle of the back.
 */
const withTips = (parts: readonly BodyPart[], leadOf: Precedence): Precedence => (a, b) => {
  const own = leadOf(a, b);
  if (Math.abs(own) > TIP_DEPTH) return own;
  const [above, below] = [limbOf(a, parts), limbOf(b, parts)];
  const byFirst = above === undefined || above.id === b.id ? 0 : leadOf(above, b);
  if (own * byFirst < 0) return byFirst;
  const bySecond = below === undefined || below.id === a.id ? 0 : leadOf(a, below);
  return own * bySecond < 0 ? bySecond : own;
};

/** Asked many times for the same two parts, and worked out once. */
const remembered = (work: Precedence): Precedence => {
  const known = new Map<PartId, Map<PartId, number>>();
  return (a, b) => {
    const [first, second, sign] = a.id < b.id ? [a, b, 1] : [b, a, -1];
    const row = known.get(first.id) ?? new Map<PartId, number>();
    known.set(first.id, row);
    const lead = row.get(second.id) ?? work(first, second);
    row.set(second.id, lead);
    return sign * lead;
  };
};

/** How much of the outline of the head, as a share of it, the neck may cover and the head still goes down over it. */
const CHIN = 0.26;

/**
 * A head that is tilted back lies behind the trunk as a whole, and the round end of the neck would be drawn through the face
 * like a collar. But where no more than its chin meets the trunk, the head sits on the neck as it does upright. A shoulder before
 * the head belongs to the trunk, and both stay in front.
 */
const isOnlyChin = (head: BodyPart, trunk: BodyPart): boolean => {
  const edge = head.pieces.flatMap(({ corners }) => corners);
  const covered = edge.filter((place) => trunk.pieces.some((piece) => spanInside({ from: place, to: place }, piece, 0) !== null));
  return covered.length <= CHIN * edge.length;
};

/** So much of the ball of a shoulder, as a share of its reach, has to lie over the head. */
const SHOULDER = 0.5;

/** Whether the ball of a shoulder reaches over the head, and not only its rim. */
const meetsShoulder = (head: BodyPart, parts: readonly BodyPart[]): boolean => parts.some(({ id, joint }) =>
  id !== 'head' && joint?.parent === 'torso' && head.pieces.some((piece) => {
    const at: Vec2 = [joint.at[0], joint.at[1]];
    return spanInside({ from: at, to: at }, piece, SHOULDER * joint.reach) !== null;
  }));

const measuredIn = (parts: readonly BodyPart[], ctx: RenderContext): Precedence => {
  const behind = headDepth(ctx) - trunkDepth(ctx.skeleton);
  const leadOfHead = (head: BodyPart, trunk: BodyPart): number => (behind < 0 && isOnlyChin(head, trunk) && !meetsShoulder(head, parts) ? -behind : behind);
  return (a, b) => {
    if (a.id === 'head' && b.id === 'torso') return leadOfHead(a, b);
    if (a.id === 'torso' && b.id === 'head') return -leadOfHead(b, a);
    return measuredLead(a, b, ctx.proj.s);
  };
};

/**
 * Whoever looks at one edge knows only the pieces near it. The answer is remembered for the whole picture, so it has to be that for the whole
 * parts, or the first edge that is looked at would decide for an arm, and a filled body would say something else.
 */
const ofWholeParts = (parts: readonly BodyPart[], precedence: Precedence): Precedence => {
  const whole = new Map(parts.map((part) => [part.id, part]));
  return (a, b) => precedence(whole.get(a.id) ?? a, whole.get(b.id) ?? b);
};

export const precedenceIn = (parts: readonly BodyPart[], ctx: RenderContext): Precedence =>
  ofWholeParts(parts, remembered(withTips(parts, remembered(measuredIn(parts, ctx)))));
