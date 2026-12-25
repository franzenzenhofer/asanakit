/**
 * Arms and legs with a shape, for the styles that have a body. Every segment is a round body that gets thinner from
 * joint to joint, with the radii of the body table (`core/body.ts`), seen by the camera.
 *
 * Two segments share the ball at their joint, so filled in one colour they are one limb. As an outline the later one
 * would draw its round end across the earlier one. So each segment opens its neighbours at the joint they share,
 * and what is left is one line round the limb.
 */
import { type EndRadii, LIMB_RADII } from '../../core/body.js';
import type { ViewBone } from '../camera.js';
import type { RenderContext } from '../context.js';
import { el, group, type SvgNode } from '../svg.js';
import { insideOf, openingPath, openTaperPath, type Taper, taperPath } from './taper.js';

const taperOf = (bone: ViewBone, radii: EndRadii, { proj, skeleton }: RenderContext): Taper => {
  const size = proj.s * skeleton.scale;
  return {
    from: { centre: proj.p(bone.start), radius: radii.start * size },
    to: { centre: proj.p(bone.end), radius: radii.end * size },
  };
};

/** The segments that meet this one at a joint, each seen from that joint. */
const neighboursOf = (bone: ViewBone, ctx: RenderContext): Taper[] => {
  const { bones, source } = ctx.skeleton;
  const parent = source.rig.bones.find(({ id }) => id === bone.id)?.parent;
  return source.rig.bones.flatMap(({ id, parent: itsParent }) => {
    const radii = LIMB_RADII[id];
    if (radii === undefined) return [];
    const taper = taperOf(bones[id], radii, ctx);
    if (itsParent === bone.id) return [taper];
    return id === parent ? [{ from: taper.to, to: taper.from }] : [];
  });
};

const solid = (bone: ViewBone, taper: Taper, tone: string): SvgNode =>
  el('path', { 'data-bone': bone.id, 'data-side': bone.side, d: taperPath(taper), fill: tone });

/** A segment that grows out of the trunk. The trunk itself is round there, so its line is open at that end. */
const isRoot = (bone: ViewBone, { skeleton }: RenderContext): boolean => {
  const parent = skeleton.source.rig.bones.find(({ id }) => id === bone.id)?.parent ?? null;
  return parent === null || LIMB_RADII[parent] === undefined;
};

const opening = (taper: Taper, { style, proj }: RenderContext): SvgNode =>
  el('path', {
    'data-part': 'joint-opening',
    d: openingPath(taper, style.figure.strokeWidth * proj.s),
    fill: style.background,
  });

/**
 * The paper inside the outline of a segment, and its line. The paper never reaches under the line: at the trunk the line
 * of the shoulder or the hip lies there, and it goes on past the limb.
 */
const outlined = (bone: ViewBone, taper: Taper, tone: string, ctx: RenderContext): SvgNode => {
  const { proj, style } = ctx;
  const width = style.figure.strokeWidth * proj.s;
  return group({}, [
    el('path', { 'data-part': 'limb-inside', d: taperPath(insideOf(taper, width)), fill: style.background }),
    el('path', {
      'data-bone': bone.id,
      'data-side': bone.side,
      d: isRoot(bone, ctx) ? openTaperPath(taper) : taperPath(taper),
      fill: 'none',
      stroke: tone,
      'stroke-width': width,
    }),
    ...neighboursOf(bone, ctx).map((neighbour) => opening(neighbour, ctx)),
  ]);
};

/** What the outline of the trunk has to leave open, so that it draws no line across an arm or a leg that begins there. */
export const limbOpenings = (ctx: RenderContext): SvgNode[] =>
  Object.values(ctx.skeleton.bones).flatMap((bone) => {
    const radii = LIMB_RADII[bone.id];
    return radii === undefined || !isRoot(bone, ctx) ? [] : [opening(taperOf(bone, radii, ctx), ctx)];
  });

/** A segment of an arm or a leg as the style wants it, or null for a bone that is no limb and in a line style. */
export const limbShape = (bone: ViewBone, tone: string, ctx: RenderContext): SvgNode | null => {
  const radii = LIMB_RADII[bone.id];
  const { body } = ctx.style.figure;
  if (radii === undefined || body === 'line') return null;
  const taper = taperOf(bone, radii, ctx);
  return body === 'solid' ? solid(bone, taper, tone) : outlined(bone, taper, tone, ctx);
};
