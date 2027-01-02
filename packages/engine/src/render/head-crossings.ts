/**
 * Where a limb of a line figure runs over the head or under it.
 *
 * The head hides what is behind it: such a line goes down before the head. A limb in front is drawn over the head, and there the
 * outline of the head stops right beside it, as any line does behind another one (`gaps.ts`). So it is the limb that goes on.
 */
import { headFrame } from '../core/head.js';
import type { BoneId } from '../core/types.js';
import { add, dot, len, lerp, scale, sub, type Vec2 } from '../core/vec2.js';
import { boneLines } from './bone-lines.js';
import { viewProjector } from './camera.js';
import type { RenderContext } from './context.js';
import { type Ellipse, unplaced } from './ellipse.js';
import type { BoneLine } from './gaps.js';
import { inkWidth } from './hand.js';
import { headOutline, headShape } from './head-shape.js';
import type { Edge } from './lifted-mark.js';
import { JUST_IN_FRONT } from './paint-order.js';

export interface HeadCrossing {
  readonly bone: BoneId;
  readonly isInFront: boolean;
  readonly line: BoneLine;
}

/** The stretch of a line that lies in the outline of the head, in shares of its way, or null. */
const stretchIn = (head: Ellipse, { from, to }: BoneLine): readonly [number, number] | null => {
  const [start, end] = [unplaced(head, from), unplaced(head, to)];
  const way = sub(end, start);
  // In the unit circle: where its length is 1.
  const [a, b, c] = [dot(way, way), dot(start, way), dot(start, start) - 1];
  const root = b * b - a * c;
  if (a === 0 || root <= 0) return null;
  const [first, last] = [Math.max((-b - Math.sqrt(root)) / a, 0), Math.min((-b + Math.sqrt(root)) / a, 1)];
  return first < last ? [first, last] : null;
};

/** The neck ends at the head and crosses nothing. */
export const headCrossings = (ctx: RenderContext): HeadCrossing[] => {
  const { skeleton, style, proj } = ctx;
  if (style.head.shape === 'none' || style.figure.body !== 'line') return [];
  const head = headOutline(headShape(ctx));
  const depth = viewProjector(skeleton.camera)(headFrame(skeleton.source).centre)[2];
  return [...boneLines(ctx)].filter(([bone]) => bone !== 'neck').flatMap(([bone, line]) => {
    const stretch = stretchIn(head, line);
    if (stretch === null) return [];
    const [near, far] = line.depths;
    const ahead = near + ((far - near) * (stretch[0] + stretch[1])) / 2 - depth * proj.s;
    return [{ bone, line, isInFront: ahead > -JUST_IN_FRONT * proj.s }];
  });
};

/**
 * Farther from the middle of the head than this, in shares of its radius, a line meets the outline at less than 37 degrees. It runs along it
 * then, and the outline stays whole, as any line does behind one that crosses it so flat (`gaps.ts`).
 */
const ALONG = 0.8;

/** The same for a limb that ends on the head. Farther out than this, its strip would take the side of the head away with nothing beside it. */
const ALONG_AT_AN_END = 0.5;

/** With more limbs than this over it the outline would be in shreds, a cap and two horns, and nobody would see a head. It stays whole then too. */
const MOST = 1;

/** In half strips: a line that ends this near to the outline goes on over it, or a crumb of the outline would be left past its end. */
const PAST_END = 3;

/** How far it is from a point, straight on, to where the way leaves the head for the last time. */
const leavesAfter = (head: Ellipse, at: Vec2, way: Vec2): number => {
  const [start, end] = [unplaced(head, at), unplaced(head, add(at, way))];
  const step = sub(end, start);
  const [a, b, c] = [dot(step, step), dot(start, step), dot(start, start) - 1];
  return b * b < a * c ? 0 : (-b + Math.sqrt(b * b - a * c)) / a;
};

/**
 * The places that a limb keeps clear of the outline, each as the edges round it: a strip on both sides of the line, closed where
 * the limb ends in the head.
 */
export const clearOfLimbs = (crossings: readonly HeadCrossing[], ctx: RenderContext): Edge[][] => {
  const { skeleton, style, proj } = ctx;
  if (style.figure.occlusionGap <= 0) return [];
  const head = headOutline(headShape(ctx));
  const reach = inkWidth({ hand: style.hand, width: style.figure.strokeWidth * proj.s }) / 2 + style.figure.occlusionGap * proj.s;
  const over = crossings.filter(({ isInFront, line }) => isInFront && nearestIn(head, line) < (endsIn(head, line) ? ALONG_AT_AN_END : ALONG));
  const limbs = new Set(over.map(({ bone }) => `${skeleton.source.bones[bone].group} ${skeleton.source.bones[bone].side}`));
  return limbs.size > MOST ? [] : over.map(({ line: { from, to } }) => {
    const along = scale(sub(to, from), 1 / len(sub(to, from)));
    const right: Vec2 = [-along[1], along[0]];
    const edge = (at: Vec2, way: Vec2): Edge => (point) => dot(sub(point, at), way) - reach;
    const ends = ([[from, scale(along, -1)], [to, along]] as const).filter(([at, way]) => leavesAfter(head, at, way) > PAST_END * reach);
    return [edge(from, right), edge(from, scale(right, -1)), ...ends.map(([at, way]) => edge(at, way))];
  });
};

/** Whether the line stops on the head. The bones of a limb that goes on from there are looked at one by one: each of them stops there too. */
const endsIn = (head: Ellipse, { from, to }: BoneLine): boolean => [from, to].some((end) => len(unplaced(head, end)) < 1);

/** How near the line comes to the middle of the head if it goes on for ever: 0 is the middle and 1 the outline. */
const nearestIn = (head: Ellipse, { from, to }: BoneLine): number => {
  const [start, end] = [unplaced(head, from), unplaced(head, to)];
  const way = sub(end, start);
  return len(lerp(start, end, -dot(start, way) / dot(way, way)));
};
