/**
 * The near end of an arm or a leg that has another tone than the trunk. The ball in which the two meet belongs to both, so which tone it
 * had was decided by which of them lay in front: a thigh over the trunk began with a grey disc on it, one under the trunk had a black cap,
 * and the same hip changed when the camera went round the body. Now the trunk has the ball in every view, and the tone of the
 * limb begins at a cut straight across it, one radius of the ball away from the joint.
 *
 * A limb that lies under the trunk has no cut: there the round end of the trunk is its border, and beside it the corner of a cut would stick out.
 */
import { add, dist, scale, sub, type Vec2 } from '../../core/vec2.js';
import type { RenderContext } from '../context.js';
import { type Outline, outlineOf, sharedBy } from './convex.js';
import { limbTaper } from './limbs.js';
import type { PartId } from './parts.js';
import type { IsOver } from './pile.js';
import { wholeIslands } from './remainder.js';
import { isSmall, statureOf } from './scraps.js';
import { type Taper, taperOutline } from './taper.js';

/** The limbs that grow out of the trunk and do not have its tone. */
const ROOTS: readonly PartId[] = ['upperArmL', 'thighL'];

/** In statures: so far a cap lies over the trunk all round and over its limb at the cut, or the paper would shine through. */
const OVER = 0.0008;

/** In radii of the ball: a limb that points at the camera and looks out beyond the cut by less is a crescent, and the trunk has all of it. */
const LEAST_BEYOND = 0.5;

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
  /** Whether nothing of it looks out beyond the cut. */
  readonly isAllCap: boolean;
  /** Whether the trunk lies over it. */
  readonly isUnder: boolean;
}

const rootOf = (part: PartId, isOver: IsOver, ctx: RenderContext): Root | null => {
  const { stroke, strokeLeft } = ctx.style.figure;
  const taper = part === 'torso' || !ROOTS.includes(part) || stroke === strokeLeft ? null : limbTaper(part, ctx);
  if (taper === null) return null;
  const { from, to } = taper;
  return { taper, isAllCap: dist(from.centre, to.centre) + to.radius < (1 + LEAST_BEYOND) * from.radius, isUnder: isOver('torso', part) };
};

/** The ball of a joint as an outline. */
const ballOf = ({ from }: Taper, margin: number): Outline => outlineOf(taperOutline({ from, to: from }, margin));

/** What of a limb has the tone of the trunk, or null for a part of which nothing has. */
export const capOf = (part: PartId, isOver: IsOver, ctx: RenderContext): Outline | null => {
  const root = rootOf(part, isOver, ctx);
  if (root === null) return null;
  const { taper, isAllCap, isUnder } = root;
  if (isUnder && !isAllCap) return ballOf(taper, OVER * ctx.proj.s);
  const whole = outlineOf(taperOutline(taper, OVER * ctx.proj.s));
  return isAllCap ? whole : sharedBy(whole, across(taper, taper.from.radius, -FAR * taper.from.radius));
};

/** Whether nothing is seen of a limb but its cap: it points at the camera. Its own tone would come out in the gaps that the cap keeps. */
export const isAllCap = (part: PartId, isOver: IsOver, ctx: RenderContext): boolean => rootOf(part, isOver, ctx)?.isAllCap === true;

/** Whether a limb begins at a straight cut. */
export const isCut = (part: PartId, isOver: IsOver, ctx: RenderContext): boolean => rootOf(part, isOver, ctx)?.isUnder === false;

/** The same pieces of a part without what has the tone of the trunk. */
export const beyondCap = (part: PartId, pieces: readonly Outline[], isOver: IsOver, ctx: RenderContext): readonly Outline[] => {
  const root = rootOf(part, isOver, ctx);
  if (root === null || root.isAllCap || root.isUnder) return pieces;
  const { taper } = root;
  const beyond = across(taper, taper.from.radius - OVER * ctx.proj.s, FAR * taper.from.radius);
  // Its side of the arch between the thighs lies in the cap but for a speck.
  const isLarge = (rest: Outline): boolean => !isSmall(wholeIslands([rest]), statureOf(ctx));
  return pieces.map((piece) => sharedBy(piece, beyond)).filter((rest, i): rest is Outline => rest !== null && (i === 0 || isLarge(rest)));
};
