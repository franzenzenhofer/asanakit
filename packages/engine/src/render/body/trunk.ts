/**
 * The trunk with a shape, for the styles that have a body: from the hips to the base of the head, with the shoulders and
 * the hip joints. It is one body in space, and the picture is what the camera sees of it. No camera is special.
 *
 * The body is made of convex pieces (`core/body-pieces.ts`): what lies between two neighbouring cross sections of the
 * spine, and the girdles, which reach out to the balls of the shoulders and hips where the arms and legs begin. The pieces
 * overlap and are the parts of one path, so filled they are one shape, in the deepest fold too.
 *
 * An outline is that shape a little larger in the colour of the line, and on it the same shape a little smaller in the
 * colour of the paper. What is left is one line round everything, and it can never run through the inside.
 */
import { girdles, rootBall, trunkParts, type TrunkPart, trunkSections } from '../../core/body-pieces.js';
import { STATIONS_PER_BONE } from '../../core/spine-curve.js';
import type { BoneId } from '../../core/types.js';
import type { RenderContext } from '../context.js';
import { el, group, type SvgNode } from '../svg.js';
import { ovalOf } from './ellipsoid.js';
import { hullPath, type Oval } from './hull.js';
import { limbOpenings } from './limbs.js';
import { musclePatches } from './muscle-regions.js';

const curveOf = (ctx: RenderContext): Oval[] => trunkSections(ctx.skeleton.source).map((section) => ovalOf(section, ctx));

/** The ball in which an arm or a leg begins. */
const ballIn = (ctx: RenderContext) => (limb: BoneId): Oval => ovalOf(rootBall(ctx.skeleton.source, limb), ctx);

/** The trunk behind other parts and in front of them. */
export interface TrunkBody {
  /** Each as the ovals that one band holds together. */
  readonly pieces: readonly TrunkPart<Oval>[];
  /**
   * The same in few pieces, one for each bone and the girdles: what it covers of something behind it. In the hollow of a
   * bend they reach a little farther out than the trunk does, by less than can be seen.
   */
  readonly cover: readonly (readonly Oval[])[];
}

export const trunkBody = (ctx: RenderContext): TrunkBody => {
  const curve = curveOf(ctx);
  const bones = Array.from({ length: (curve.length - 1) / STATIONS_PER_BONE }, (_, i) => i * STATIONS_PER_BONE);
  const cover = [...bones.map((from) => curve.slice(from, from + STATIONS_PER_BONE + 1)), ...girdles(curve, ballIn(ctx)).map(({ rounds }) => rounds)];
  return { pieces: trunkParts(curve, ballIn(ctx)), cover };
};

/**
 * Only for a style with a body. It has the colour of the right side, like the spine of a line figure. A filled one that is
 * interrupted has the path `withGaps` instead of its own.
 */
export const trunkShape = (ctx: RenderContext, withGaps?: string): SvgNode => {
  const { style, proj } = ctx;
  const { body, stroke, strokeWidth } = style.figure;
  const pieces = trunkParts(curveOf(ctx), ballIn(ctx));
  const shape = (margin: number): string => pieces.map(({ rounds }) => hullPath(rounds, margin)).join('');
  if (body === 'solid') {
    return group({}, [el('path', { 'data-part': 'torso', d: withGaps ?? shape(0), fill: stroke }), ...musclePatches('torso', ctx)]);
  }

  const halfLine = (strokeWidth * proj.s) / 2;
  return group({}, [
    el('path', { 'data-part': 'torso', d: shape(halfLine), fill: stroke }),
    el('path', { 'data-part': 'torso-inside', d: shape(-halfLine), fill: style.background }),
    ...musclePatches('torso', ctx),
    ...limbOpenings(ctx),
  ]);
};
