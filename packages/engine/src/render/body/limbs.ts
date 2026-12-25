/**
 * Arms and legs with a shape, for the styles that have a body. Every segment is a round body that gets thinner from
 * joint to joint, with the radii of the body table (`core/body.ts`), seen by the camera.
 *
 * Two segments share the ball at their joint, so filled in one colour they are one limb. As an outline the later one
 * would draw its round end across the earlier one. So each segment opens its neighbours at the joint they share,
 * and what is left is one line round the limb. The limb ends in a hand or a foot, which has a shape of its own
 * (`hands-feet.ts`) and closes the line.
 */
import { type EndRadii, LIMB_RADII } from '../../core/body.js';
import type { BoneId } from '../../core/types.js';
import type { ViewBone } from '../camera.js';
import type { RenderContext } from '../context.js';
import { el, group, type SvgNode } from '../svg.js';
import { handOrFootInside, handOrFootOpening, handOrFootPath, isHandOrFoot } from './hands-feet.js';
import { insideOf, openingPath, openTaperPath, type Taper, taperPath } from './taper.js';

const taperOf = (bone: ViewBone, radii: EndRadii, { proj, skeleton }: RenderContext): Taper => {
  const size = proj.s * skeleton.scale;
  return {
    from: { centre: proj.p(bone.start), radius: radii.start * size },
    to: { centre: proj.p(bone.end), radius: radii.end * size },
  };
};

/** A segment of an arm or a leg in the picture, or null for a bone that is none. */
export const limbTaper = (id: BoneId, ctx: RenderContext): Taper | null => {
  const radii = LIMB_RADII[id];
  return radii === undefined ? null : taperOf(ctx.skeleton.bones[id], radii, ctx);
};

export const reversed = ({ from, to }: Taper): Taper => ({ from: to, to: from });

const solid = (bone: ViewBone, d: string, tone: string): SvgNode =>
  el('path', { 'data-bone': bone.id, 'data-side': bone.side, d, fill: tone });

/** A segment that grows out of the trunk. The trunk itself is round there, so its line is open at that end. */
const isRoot = (bone: ViewBone, { skeleton }: RenderContext): boolean => {
  const parent = skeleton.source.rig.bones.find(({ id }) => id === bone.id)?.parent ?? null;
  return parent === null || LIMB_RADII[parent] === undefined;
};

/** A segment that ends in a hand or a foot, whose outline goes round that end. */
const endsInHandOrFoot = (bone: ViewBone, { skeleton }: RenderContext): boolean =>
  skeleton.source.rig.bones.some(({ id, parent }) => parent === bone.id && isHandOrFoot(id));

const lineRound = (bone: ViewBone, taper: Taper, ctx: RenderContext): string => {
  if (isRoot(bone, ctx)) return openTaperPath(taper);
  return endsInHandOrFoot(bone, ctx) ? openTaperPath(reversed(taper)) : taperPath(taper);
};

const lineWidth = ({ style, proj }: RenderContext): number => style.figure.strokeWidth * proj.s;

const openingOf = (d: string, { style }: RenderContext): SvgNode =>
  el('path', { 'data-part': 'joint-opening', d, fill: style.background });

const opening = (taper: Taper, ctx: RenderContext): SvgNode => openingOf(openingPath(taper, lineWidth(ctx)), ctx);

/**
 * A limb seen from the hand or foot at its tip. Where it points at the camera, the thick joint at its other end lies behind
 * the hand or foot like a disc, and to open that disc would wipe out the outline of a sole.
 */
const noThickerThanItsTip = ({ from, to }: Taper): Taper => ({ from: to, to: { centre: from.centre, radius: to.radius } });

/** What opens the neighbours of a bone at the joints they share. */
const neighbourOpenings = (bone: ViewBone, ctx: RenderContext): SvgNode[] => {
  const { bones, source } = ctx.skeleton;
  const parent = source.rig.bones.find(({ id }) => id === bone.id)?.parent;
  return source.rig.bones.flatMap(({ id, parent: itsParent }) => {
    const isChild = itsParent === bone.id;
    if (isChild && isHandOrFoot(id)) return [openingOf(handOrFootOpening(id, ctx), ctx)];
    const radii = LIMB_RADII[id];
    if (radii === undefined || (!isChild && id !== parent)) return [];
    const taper = taperOf(bones[id], radii, ctx);
    if (isHandOrFoot(bone.id)) return [opening(noThickerThanItsTip(taper), ctx)];
    return [opening(isChild ? taper : reversed(taper), ctx)];
  });
};

/**
 * The paper inside the outline of a segment, and its line. The paper never reaches under the line: at the trunk the line
 * of the shoulder or the hip lies there, and it goes on past the limb.
 */
const outlined = (bone: ViewBone, taper: Taper, tone: string, ctx: RenderContext): SvgNode => {
  const width = lineWidth(ctx);
  return group({}, [
    el('path', { 'data-part': 'limb-inside', d: taperPath(insideOf(taper, width)), fill: ctx.style.background }),
    el('path', {
      'data-bone': bone.id,
      'data-side': bone.side,
      d: lineRound(bone, taper, ctx),
      fill: 'none',
      stroke: tone,
      'stroke-width': width,
    }),
    ...neighbourOpenings(bone, ctx),
  ]);
};

/** A hand or a foot as an outline. Its line is, like that of the trunk, a larger shape in the tone with a smaller one of paper on it. */
const handOrFoot = (bone: ViewBone, tone: string, ctx: RenderContext): SvgNode => {
  return group({}, [
    solid(bone, handOrFootPath(bone.id, lineWidth(ctx) / 2, ctx), tone),
    el('path', { 'data-part': 'limb-inside', d: handOrFootInside(bone.id, ctx), fill: ctx.style.background }),
    ...neighbourOpenings(bone, ctx),
  ]);
};

/** What the outline of the trunk has to leave open, so that it draws no line across an arm or a leg that begins there. */
export const limbOpenings = (ctx: RenderContext): SvgNode[] =>
  Object.values(ctx.skeleton.bones).flatMap((bone) => {
    const radii = LIMB_RADII[bone.id];
    return radii === undefined || !isRoot(bone, ctx) ? [] : [opening(taperOf(bone, radii, ctx), ctx)];
  });

/**
 * A segment of an arm or a leg as the style wants it, or null for a bone that is no limb and in a line style. A filled one
 * that is interrupted has the path `withGaps` instead of its own.
 */
export const limbShape = (bone: ViewBone, tone: string, ctx: RenderContext, withGaps?: string): SvgNode | null => {
  const { body } = ctx.style.figure;
  if (body === 'line') return null;
  const isFilled = body === 'solid';
  if (isHandOrFoot(bone.id)) {
    return isFilled ? solid(bone, withGaps ?? handOrFootPath(bone.id, 0, ctx), tone) : handOrFoot(bone, tone, ctx);
  }
  const taper = limbTaper(bone.id, ctx);
  if (taper === null) return null;
  return isFilled ? solid(bone, withGaps ?? taperPath(taper), tone) : outlined(bone, taper, tone, ctx);
};
