/**
 * The bones of the figure, as something to paint.
 *
 * In a line figure every bone is a pen mark of its own from joint to joint, with round ends, so two bones that meet lie
 * over each other there: no gap, and no corner that could be cut or grow a spike when a knee bends sharply. Where a bone
 * runs behind another line of the figure the pen is lifted (`gaps.ts`).
 * A style with a body gives the arms, the legs and the trunk a shape instead (`body/limbs.ts`, `body/trunk.ts`).
 */
import { bodyPoint, HEAD_RADII, OUTER_TOES } from '../core/body.js';
import type { BoneId } from '../core/types.js';
import { interruptedPaths, type PartId } from './body/interrupted.js';
import { limbShape } from './body/limbs.js';
import { musclePatches } from './body/muscle-regions.js';
import { trunkShape } from './body/trunk.js';
import { snapView, viewProjector, type ViewBone, type ViewSkeleton } from './camera.js';
import type { RenderContext } from './context.js';
import { arrivalAt } from './ellipse.js';
import { type BoneLine, type Gap, gapsOf } from './gaps.js';
import { drawnLine, inkWidth } from './hand.js';
import { headOutline, headShape } from './head-shape.js';
import { type Deep, inPaintOrder, JUST_IN_FRONT, type Primitive, type Segment } from './paint-order.js';
import { STYLES } from './styles.js';
import { el, group, type SvgNode } from './svg.js';

/** A mark on the paper that stands for these bones: one of them, or all of the trunk. */
export interface BoneMark extends Primitive {
  readonly bones: readonly BoneId[];
}

const TRUNK_BONES: readonly BoneId[] = ['pelvis', 'spine', 'thorax', 'neck', 'clavicleL', 'clavicleR', 'hipL', 'hipR'];

const trunkDepth = (skeleton: ViewSkeleton): number => {
  const depths = TRUNK_BONES.map((id) => skeleton.bones[id].depth);
  return snapView(depths.reduce((sum, d) => sum + d, 0) / depths.length);
};

/**
 * Where the head goes down. Beside a trunk with a shape, an upright head is about as deep as the trunk, and the neck, which
 * is part of the trunk, would run over the chin. The head is deeper than the neck, so it lies over the neck unless it is
 * behind the trunk by more than half its own depth.
 */
export const headDepth = ({ skeleton, style }: RenderContext): number => {
  const { depth } = skeleton.bones.head;
  const trunk = trunkDepth(skeleton);
  const isBehind = trunk - depth > HEAD_RADII.front * skeleton.scale;
  return style.figure.body === 'line' || isBehind ? depth : Math.max(depth, trunk + JUST_IN_FRONT);
};

export const HEAD_KEY = 'head';

/** The stroke of a foot ends at the outer toes, which are in sight from the front too, and not at the end of its bone. */
const footLine = (bone: ViewBone, { skeleton, proj }: RenderContext): BoneLine => {
  const { bones, scale } = skeleton.source;
  const [x, y, depth] = viewProjector(skeleton.camera)(bodyPoint(bones[bone.id], OUTER_TOES, scale));
  return { from: proj.p(bone.start), to: proj.p([x, y]), depths: [bone.depths[0] * proj.s, depth * proj.s] };
};

/**
 * The line of a bone. The neck reaches to the outline of the head and no further: seen at a slant the end of its bone lies
 * inside the outline, and in a style with a small round head short of it.
 */
const lineOf = (bone: ViewBone, ctx: RenderContext): BoneLine => {
  if (bone.id === 'footL' || bone.id === 'footR') return footLine(bone, ctx);
  const { proj, style } = ctx;
  const [from, end] = [proj.p(bone.start), proj.p(bone.end)];
  const endsAtHead = bone.id === 'neck' && style.head.shape !== 'none';
  const to = endsAtHead ? arrivalAt(headOutline(headShape(ctx)), from, end) : end;
  return { from, to, depths: [bone.depths[0] * proj.s, bone.depths[1] * proj.s] };
};

/**
 * A bone, laid down as a pen mark. perfect-freehand gives back the OUTLINE of
 * the mark, so it is filled, not stroked - which is what a pen mark is. A style
 * with no hand in it (`hand: 0`) gets the old ruled line, stroked as before.
 */
const boneLine = (bone: ViewBone, { from, to }: BoneLine, gaps: readonly Gap[], { proj, style }: RenderContext): SvgNode => {
  const width = style.figure.strokeWidth * proj.s;
  const colour = toneOf(bone, style.figure);
  return el('path', {
    'data-bone': bone.id,
    'data-side': bone.side,
    d: drawnLine(from, to, { hand: style.hand, width }, gaps),
    fill: style.hand > 0 ? colour : 'none',
    stroke: style.hand > 0 ? 'none' : colour,
    'stroke-width': style.hand > 0 ? undefined : width,
    'stroke-linecap': style.hand > 0 ? undefined : style.figure.lineCap,
  });
};

const toneOf = (bone: ViewBone, { stroke, strokeLeft }: RenderContext['style']['figure']): string =>
  bone.side === 'left' ? strokeLeft : stroke;

const segmentsOf = (bones: readonly BoneId[], { source }: ViewSkeleton): Segment[] =>
  bones.map((id) => [source.bones[id].start, source.bones[id].end]);

const markOf = (bone: ViewBone, node: SvgNode, { skeleton }: RenderContext): BoneMark =>
  ({ depth: bone.depth, key: bone.id, node, bones: [bone.id], lines: segmentsOf([bone.id], skeleton) });

/** Every bone but the one in the head. That one is no line: what shows it is the head itself (`head.ts`). */
const lineMarks = (ctx: RenderContext): BoneMark[] => {
  const { skeleton, style, proj } = ctx;
  const { occlusionGap, strokeWidth } = style.figure;
  const widthOf = (line: number): number => inkWidth({ hand: style.hand, width: line * proj.s });
  const bones = Object.values(skeleton.bones).filter(({ id }) => id !== 'head');
  const lines = new Map(bones.map((bone) => [bone.id, lineOf(bone, ctx)]));
  const gaps = occlusionGap <= 0 ? undefined : gapsOf(lines, {
    width: widthOf(STYLES[style.id].figure.strokeWidth), drawn: widthOf(strokeWidth), gap: occlusionGap * proj.s,
    ends: style.hand > 0 ? 'cut' : 'round',
  });
  return bones.map((bone) => markOf(bone, boneLine(bone, lines.get(bone.id) as BoneLine, gaps?.get(bone.id) ?? [], ctx), ctx));
};

/** Behind the name of every bone, so at one depth the trunk covers the arms as it covers the legs. */
const TRUNK_KEY = '~torso';

/** The shapes of a filled body that another part runs in front of. An outline needs no gap (`body/interrupted.ts`). */
const pathsWithGaps = (ctx: RenderContext): ReadonlyMap<PartId, string> => {
  const { skeleton, style } = ctx;
  if (style.figure.body !== 'solid' || style.figure.occlusionGap <= 0) return new Map();
  const limbs = Object.values(skeleton.bones).filter(({ id }) => id !== 'head' && !TRUNK_BONES.includes(id));
  const parts = inPaintOrder<Deep & { readonly part: PartId }>([
    ...limbs.map(({ id, depth }) => ({ part: id, key: id, depth })),
    { part: 'torso', key: TRUNK_KEY, depth: trunkDepth(skeleton) },
    ...(style.head.shape === 'none' ? [] : [{ part: 'head', key: HEAD_KEY, depth: headDepth(ctx) } as const]),
  ]);
  return interruptedPaths(parts.map(({ part }) => part), ctx);
};

/** One mark stands for all bones of the trunk, and each segment of an arm or a leg has its own. */
const bodyMarks = (ctx: RenderContext): BoneMark[] => {
  const { skeleton } = ctx;
  const paths = pathsWithGaps(ctx);
  const limbs = Object.values(skeleton.bones).flatMap((bone) => {
    const shape = limbShape(bone, toneOf(bone, ctx.style.figure), ctx, paths.get(bone.id));
    return shape === null ? [] : [markOf(bone, shape, ctx)];
  });
  const trunk: BoneMark = {
    depth: trunkDepth(skeleton),
    key: TRUNK_KEY,
    node: trunkShape(ctx, paths.get('torso')),
    bones: TRUNK_BONES,
    lines: segmentsOf(TRUNK_BONES, skeleton),
  };
  return [...limbs, trunk];
};

/** The muscles of a line figure have no body to lie in, so each lies under the line of the bone it belongs to. */
const withMuscles = (mark: BoneMark, ctx: RenderContext): BoneMark => {
  const [bone] = mark.bones;
  const patches = musclePatches(bone === 'spine' ? 'torso' : bone as BoneId, ctx);
  return patches.length === 0 ? mark : { ...mark, node: group({}, [...patches, mark.node]) };
};

export const boneMarks = (ctx: RenderContext): BoneMark[] =>
  ctx.style.figure.body === 'line' ? lineMarks(ctx).map((mark) => withMuscles(mark, ctx)) : bodyMarks(ctx);
