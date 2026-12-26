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
import { dist, scale, sub } from '../../core/vec2.js';
import type { ViewBone } from '../camera.js';
import type { RenderContext } from '../context.js';
import { el, group, type SvgNode } from '../svg.js';
import { handOrFootInside, handOrFootOpening, handOrFootPath, heelReach, isHandOrFoot } from './hands-feet.js';
import { musclePatches, type Stretch } from './muscle-regions.js';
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

const filled = (bone: ViewBone, d: string, tone: string): SvgNode =>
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

/** Which end of a segment is opened: the one where it begins, or its other end. */
type End = 'start' | 'end';

/** An end of a segment that is opened. The taper begins at the joint, and what lies over it there reaches `reach` far. */
interface OpenEnd {
  readonly id: BoneId;
  readonly end: End;
  readonly taper: Taper;
  readonly reach: number;
}

/** The part of a segment that an opening uncovers. */
const uncovered = ({ taper: { from, to }, end, reach }: OpenEnd, ctx: RenderContext): Stretch => {
  const share = (reach + lineWidth(ctx)) / Math.max(dist(from.centre, to.centre), from.radius);
  return end === 'start' ? { from: -Infinity, to: share } : { from: 1 - share, to: Infinity };
};

/** The inside of a segment at one of its joints, laid down again: the paper, and the muscles on it. */
const opening = (open: OpenEnd, ctx: RenderContext): SvgNode[] =>
  [openingOf(openingPath(open.taper, lineWidth(ctx), open.reach), ctx), ...musclePatches(open.id, ctx, uncovered(open, ctx))];

/** A joint of two segments: there the other one is as round as this one. */
const openJoint = (id: BoneId, end: End, taper: Taper): OpenEnd => ({ id, end, taper, reach: taper.from.radius });

/**
 * A limb from the hand or foot at its tip. Where it points at the camera, the thick joint at its other end lies behind the
 * hand or foot like a disc, and to open that disc would wipe out the outline of a sole.
 */
const noThickerThanItsTip = ({ from, to }: Taper): Taper => ({ from, to: { centre: to.centre, radius: from.radius } });

/**
 * A segment above the hand or foot at its tip. A shin is opened until past the heel, so that the heel runs on into it and
 * leaves no line across. Where the segment is too short for that, because it points at the camera, it is no thicker than its tip.
 */
const openAboveTip = (id: BoneId, tip: BoneId, taper: Taper, ctx: RenderContext): OpenEnd => {
  const { from: { centre, radius }, to } = taper;
  const length = dist(centre, to.centre);
  const reach = length === 0 ? radius : Math.max(radius, heelReach(tip, centre, scale(sub(to.centre, centre), 1 / length), ctx));
  const isShort = length < reach + lineWidth(ctx) + to.radius;
  return { id, end: 'end', taper: isShort ? noThickerThanItsTip(taper) : taper, reach };
};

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
    if (isHandOrFoot(bone.id)) return opening(openAboveTip(id, bone.id, reversed(taper), ctx), ctx);
    return opening(isChild ? openJoint(id, 'start', taper) : openJoint(id, 'end', reversed(taper)), ctx);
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
    ...musclePatches(bone.id, ctx),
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
    filled(bone, handOrFootPath(bone.id, lineWidth(ctx) / 2, ctx), tone),
    el('path', { 'data-part': 'limb-inside', d: handOrFootInside(bone.id, ctx), fill: ctx.style.background }),
    ...neighbourOpenings(bone, ctx),
  ]);
};

/** What the outline of the trunk has to leave open, so that it draws no line across an arm or a leg that begins there. */
export const limbOpenings = (ctx: RenderContext): SvgNode[] =>
  Object.values(ctx.skeleton.bones).flatMap((bone) => {
    const radii = LIMB_RADII[bone.id];
    return radii === undefined || !isRoot(bone, ctx) ? [] : opening(openJoint(bone.id, 'start', taperOf(bone, radii, ctx)), ctx);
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
    return isFilled ? filled(bone, withGaps ?? handOrFootPath(bone.id, 0, ctx), tone) : handOrFoot(bone, tone, ctx);
  }
  const taper = limbTaper(bone.id, ctx);
  if (taper === null) return null;
  if (!isFilled) return outlined(bone, taper, tone, ctx);
  return group({}, [filled(bone, withGaps ?? taperPath(taper), tone), ...musclePatches(bone.id, ctx)]);
};
