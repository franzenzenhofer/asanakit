/**
 * The bones of the figure, as something to paint.
 *
 * In a line figure every bone is a pen mark of its own from joint to joint, with round ends, so two bones that meet lie
 * over each other there: no gap, and no corner that could be cut or grow a spike when a knee bends sharply. Where a bone
 * runs behind another line of the figure the pen is lifted (`gaps.ts`).
 * A style with a body gives the arms, the legs and the trunk a shape instead (`body/limbs.ts`, `body/trunk.ts`).
 */
import { HEAD_RADII } from '../core/body.js';
import type { BoneId } from '../core/types.js';
import { interruptedPaths } from './body/interrupted.js';
import { limbShape } from './body/limbs.js';
import { musclePatches } from './body/muscle-regions.js';
import type { PartId } from './body/parts.js';
import { trunkShape } from './body/trunk.js';
import { boneLines } from './bone-lines.js';
import { snapView, type ViewBone, type ViewSkeleton } from './camera.js';
import type { RenderContext } from './context.js';
import { type BoneLine, type Gap, gapsOf } from './gaps.js';
import { drawnLine, inkWidth } from './hand.js';
import type { HeadCrossing } from './head-crossings.js';
import { type Deep, inPaintOrder, JUST_IN_FRONT, type Primitive, type Segment } from './paint-order.js';
import { STYLES } from './styles.js';
import { el, group, type SvgNode } from './svg.js';

/** A mark on the paper that stands for these bones: one of them, or all of the trunk. */
export interface BoneMark extends Primitive {
  readonly bones: readonly BoneId[];
  /** Nothing is drawn of a part that others hide but for a scrap. */
  readonly isGone?: boolean;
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

/** How deep a line lies that runs over the head or under it: a long arm may be before the head with its middle and behind it there. */
const besideHead = (depth: number, crossing: HeadCrossing | undefined, head: number): number => {
  if (crossing === undefined) return depth;
  return crossing.isInFront ? Math.max(depth, head + JUST_IN_FRONT) : Math.min(depth, head - JUST_IN_FRONT);
};

const lineMarks = (ctx: RenderContext, crossings: readonly HeadCrossing[]): BoneMark[] => {
  const { skeleton, style, proj } = ctx;
  const { occlusionGap, strokeWidth } = style.figure;
  const widthOf = (line: number): number => inkWidth({ hand: style.hand, width: line * proj.s });
  const lines = boneLines(ctx);
  const gaps = occlusionGap <= 0 ? undefined : gapsOf(lines, {
    width: widthOf(STYLES[style.id].figure.strokeWidth), drawn: widthOf(strokeWidth), gap: occlusionGap * proj.s,
    ends: style.hand > 0 ? 'cut' : 'round',
  });
  return [...lines].map(([id, line]) => {
    const bone = skeleton.bones[id];
    const depth = besideHead(bone.depth, crossings.find((crossing) => crossing.bone === id), headDepth(ctx));
    return { ...markOf(bone, boneLine(bone, line, gaps?.get(id) ?? [], ctx), ctx), depth };
  });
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
    return shape === null ? [] : [{ ...markOf(bone, shape, ctx), isGone: paths.get(bone.id) === '' }];
  });
  const trunk: BoneMark = {
    depth: trunkDepth(skeleton),
    key: TRUNK_KEY,
    node: trunkShape(ctx, paths.get('torso')),
    bones: TRUNK_BONES,
    isGone: paths.get('torso') === '',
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

/** The crossings are those of a line figure. A body lies over the head or under it as a whole. */
export const boneMarks = (ctx: RenderContext, crossings: readonly HeadCrossing[]): BoneMark[] =>
  ctx.style.figure.body === 'line' ? lineMarks(ctx, crossings).map((mark) => withMuscles(mark, ctx)) : bodyMarks(ctx);
