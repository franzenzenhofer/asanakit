/**
 * The near end of an arm or a leg that has another tone than the trunk. The ball in which the two meet belongs to both, so which tone it
 * had was decided by which of them lay in front: a thigh over the trunk began with a grey disc on it, one under the trunk had a black cap,
 * and the same hip changed when the camera went round the body. Now the trunk has the ball in every view, and the limb grows out of it.
 *
 * What is drawn of the limb begins at a cut straight across it, just behind where its two sides touch the ball. So the cut lies under the ball, and
 * behind the ball there is nothing of the other tone that could shine through at its rim.
 */
import { add, dist, dot, lerp, scale, sub, type Vec2 } from '../../core/vec2.js';
import type { RenderContext } from '../context.js';
import { type Corners, type Outline, outlineOf, sharedBy } from './convex.js';
import { limbTaper } from './limbs.js';
import type { OutlinesAt, PartId } from './parts.js';
import { type Cover, wholeIslands } from './remainder.js';
import { isSmall, statureOf } from './scraps.js';
import { type Taper, taperOutline } from './taper.js';

/** The limbs that grow out of the trunk and do not have its tone. */
const ROOTS: readonly PartId[] = ['upperArmL', 'thighL'];

/** In statures: so much larger than the ball is its cap, and so far the limb goes on behind its cut, or the paper would shine through. */
const OVER = 0.0008;

/** In radii of the ball: what looks out beyond it by less is a crescent, and the trunk has all of it. So it is with a limb that points at the camera. */
const LEAST_BEYOND = 0.5;

/**
 * In radii of the ball: so far the cut lies behind the place where the sides touch the ball. That is halfway to the next corner of the outline
 * (`CORNER_STEP` of `taper.ts`), so that a cover has the same corners behind the cut in both its sizes.
 */
const BEHIND = 0.045;

/** In radii of the ball: farther than any limb reaches. */
const FAR = 40;

/** All that lies on one side of a line across the limb: between there and far away, `to` radii from the joint. */
const across = ({ from, to }: Taper, cut: number, end: number): Outline => {
  const along = scale(sub(to.centre, from.centre), 1 / dist(from.centre, to.centre));
  const wide: Vec2 = [-along[1] * FAR * from.radius, along[0] * FAR * from.radius];
  const [near, far] = [cut, end].toSorted((a, b) => a - b).map((way) => add(from.centre, scale(along, way))) as [Vec2, Vec2];
  return outlineOf([sub(far, wide), add(far, wide), add(near, wide), sub(near, wide)]);
};

interface Root {
  readonly taper: Taper;
  /** Whether nothing of it looks out beyond the ball. */
  readonly isAllCap: boolean;
  /** In radii of the ball: so far along the limb from its joint is the cut. */
  readonly out: number;
}

const rootOf = (part: PartId, ctx: RenderContext): Root | null => {
  const { stroke, strokeLeft } = ctx.style.figure;
  const taper = part === 'torso' || !ROOTS.includes(part) || stroke === strokeLeft ? null : limbTaper(part, ctx);
  if (taper === null) return null;
  const { from, to } = taper;
  const length = dist(from.centre, to.centre);
  return { taper, isAllCap: length + to.radius < (1 + LEAST_BEYOND) * from.radius, out: (from.radius - to.radius) / length - BEHIND };
};

/** What of a limb has the tone of the trunk, or null for a part of which nothing has. */
export const capOf = (part: PartId, ctx: RenderContext): Outline | null => {
  const root = rootOf(part, ctx);
  if (root === null) return null;
  const { taper: { from, to }, isAllCap } = root;
  return outlineOf(taperOutline({ from, to: isAllCap ? to : from }, OVER * ctx.proj.s));
};

/**
 * What the cap hides of its limb, in two sizes, or null where the limb has no cap or is nothing else. It is taken out of the limb, because the cap keeps
 * clear of a hand that lies over it, and in that gap the other tone would come out.
 */
export const hiddenByCap = (part: PartId, ctx: RenderContext): Pick<Cover, 'narrow' | 'wide' | 'band'> | null => {
  const root = rootOf(part, ctx);
  if (root === null || root.isAllCap) return null;
  const { from } = root.taper;
  const ball = (margin: number): Outline => outlineOf(taperOutline({ from, to: from }, margin));
  const over = OVER * ctx.proj.s;
  return { narrow: ball(-over), wide: ball(-over / 2), band: over / 2 };
};

/** Whether nothing is seen of a limb but its cap: it points at the camera. Its own tone would come out in the gaps that the cap keeps. */
export const isAllCap = (part: PartId, ctx: RenderContext): boolean => rootOf(part, ctx)?.isAllCap === true;

/** Whether a limb begins at a cut under its cap. */
export const isCut = (part: PartId, ctx: RenderContext): boolean => rootOf(part, ctx) !== null;

/** In radii of the ball: a limb that is seen shorter than this points more at the camera than past it. */
const SHORT = 3.4;

/** In radii of the ball: what reaches no farther along a limb lies between the ball and a side of the limb. */
const CORNER = 1.05;

/**
 * Whether a piece of a limb is no more than a corner beside its cap. Nobody can tell a limb from it if the rest is hidden. Of a short limb a
 * crescent is such a corner too. A long one goes on behind what hides it, and without its beginning it would hang on nothing.
 */
export const isBesideCap = (part: PartId, { corners }: Outline, ctx: RenderContext): boolean => {
  const taper = rootOf(part, ctx)?.taper;
  if (taper === undefined) return false;
  const { from, to } = taper;
  const length = dist(from.centre, to.centre);
  const reach = length + to.radius < SHORT * from.radius ? 1 + LEAST_BEYOND : CORNER;
  const way = (corner: Vec2): number => dot(sub(corner, from.centre), sub(to.centre, from.centre)) / length;
  return corners.every((corner) => way(corner) < reach * from.radius);
};

/** Where a shape is cut: so far along the limb from its joint. */
interface Cut {
  readonly joint: Vec2;
  readonly along: Vec2;
  readonly out: number;
}

/**
 * The corners of a convex shape with those behind the cut laid along it, one after the other from where the shape goes behind it to where it
 * comes back. So it stays convex, and the same shape with two margins keeps its corners in the same order, as a cover needs them.
 */
const laidOnto = (corners: Corners, { joint, along, out }: Cut): Corners => {
  const ways = corners.map((corner) => dot(sub(corner, joint), along) - out);
  const first = ways.findIndex((way, i) => way < 0 && (ways.at(i - 1) as number) >= 0);
  if (first < 0) return corners;
  const turned = corners.map((_, i) => (first + i) % corners.length);
  const count = turned.findIndex((i) => (ways[i] as number) >= 0);
  const crossing = (ahead: number, behind: number): Vec2 =>
    lerp(corners[ahead] as Vec2, corners[behind] as Vec2, (ways[ahead] as number) / ((ways[ahead] as number) - (ways[behind] as number)));
  const [goes, comes] = [crossing(turned.at(-1) as number, first), crossing(turned[count] as number, turned[count - 1] as number)];
  return turned.map((i, place) => (place < count ? lerp(goes, comes, count === 1 ? 0.5 : place / (count - 1)) : corners[i] as Vec2));
};

/** The shapes with which a limb covers the trunk, without its cap. Under the cap the trunk goes on: two edges that only touch let the paper shine through. */
export const coveringBeyondCap = (part: PartId, shapes: readonly OutlinesAt[], ctx: RenderContext): readonly OutlinesAt[] => {
  const root = rootOf(part, ctx);
  if (root === null) return shapes;
  if (root.isAllCap) return [];
  const { from, to } = root.taper;
  const along = scale(sub(to.centre, from.centre), 1 / dist(from.centre, to.centre));
  const cut = (margin: number): Cut => ({ joint: from.centre, along, out: root.out * (from.radius + margin) });
  // Its side of the arch between the thighs, every shape after the first, lies in the cap.
  return shapes.slice(0, 1).map((at) => (margins) => at(margins).map((corners, i) => laidOnto(corners, cut(margins[i] ?? 0))));
};

/** The same pieces of a part without what has the tone of the trunk. */
export const beyondCap = (part: PartId, pieces: readonly Outline[], ctx: RenderContext): readonly Outline[] => {
  const root = rootOf(part, ctx);
  if (root === null || root.isAllCap) return pieces;
  const { taper, out } = root;
  const beyond = across(taper, out * taper.from.radius - OVER * ctx.proj.s, FAR * taper.from.radius);
  // Its side of the arch between the thighs lies in the cap but for a speck.
  const isLarge = (rest: Outline): boolean => !isSmall(wholeIslands([rest]), statureOf(ctx));
  return pieces.map((piece) => sharedBy(piece, beyond)).filter((rest, i): rest is Outline => rest !== null && (i === 0 || isLarge(rest)));
};
