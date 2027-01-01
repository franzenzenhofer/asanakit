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
import type { BodyPart, Joint, PartId, PartPiece } from './part.js';
import type { Passage } from './round.js';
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

interface Lead {
  sum: number;
  places: number;
}

/** Every piece that the line of sight goes through at a place, the nearest first. */
const passagesAt = ({ pieces }: BodyPart, x: number, y: number): Passage[] => {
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
const depthAt = (part: BodyPart, x: number, y: number): number | null => {
  const [first, ...others] = passagesAt(part, x, y);
  if (first === undefined) return null;
  let far = first[1];
  for (const passage of others) if (passage[0] >= far) far = Math.min(far, passage[1]);
  return (first[0] + far) / 2;
};

/** Two parts, and where they are one body, if they are joined. */
interface Pair {
  readonly a: BodyPart;
  readonly b: BodyPart;
  readonly joint: Joint | null;
}

/** Adds up by how much the first part is in front of the second where these two pieces of them overlap. */
const addLead = (lead: Lead, { a, b, joint }: Pair, first: PartPiece, second: PartPiece): void => {
  const shared = areApart(first.box, second.box) ? null : sharedBy(first, second);
  if (shared === null) return;
  for (const [x, y] of placesIn(shared.corners)) {
    if (joint !== null && distanceFrom(joint, x, y) <= joint.reach) continue;
    const [depth, other] = [depthAt(a, x, y), depthAt(b, x, y)];
    if (depth === null || other === null) continue;
    lead.sum += depth - other;
    lead.places += 1;
  }
};

const byName = (a: BodyPart, b: BodyPart): number => (a.id > b.id ? 1 : -1);

const measuredLead = (a: BodyPart, b: BodyPart, unit: number): number => {
  const lead: Lead = { sum: 0, places: 0 };
  const pair: Pair = { a, b, joint: jointOfPair(a, b) };
  for (const first of a.pieces) for (const second of b.pieces) addLead(lead, pair, first, second);
  if (lead.places === 0) return 0;
  const bias = (b.id === 'torso' ? LIMB_OVER_TRUNK : 0) - (a.id === 'torso' ? LIMB_OVER_TRUNK : 0);
  const by = lead.sum / lead.places / unit + bias;
  return Math.abs(by) < SAME_DEPTH ? byName(a, b) : by;
};

/** The segment that a hand or a foot is joined to. */
const limbOf = (tip: BodyPart, parts: readonly BodyPart[]): BodyPart | undefined =>
  isHandOrFoot(tip.id as BoneId) ? parts.find(({ id }) => id === tip.joint?.parent) : undefined;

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

const measuredIn = (ctx: RenderContext): Precedence => {
  const headLead = headDepth(ctx) - trunkDepth(ctx.skeleton);
  return (a, b) => {
    if (a.id === 'head' && b.id === 'torso') return headLead;
    if (a.id === 'torso' && b.id === 'head') return -headLead;
    return measuredLead(a, b, ctx.proj.s);
  };
};

export const precedenceIn = (parts: readonly BodyPart[], ctx: RenderContext): Precedence =>
  remembered(withTips(parts, remembered(measuredIn(ctx))));
