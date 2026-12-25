/**
 * The bones of the figure, as something to paint.
 *
 * In a line figure every bone is a pen mark of its own from joint to joint, with round ends, so two bones that meet lie
 * over each other there: no gap, and no corner that could be cut or grow a spike when a knee bends sharply.
 * A style with a body gives the arms and legs a shape instead (`body/limbs.ts`).
 *
 * Bones far behind the trunk are pale. Paleness belongs to the limb and not to the bone: two half-transparent
 * marks would show a darker dot where they overlap. So the pale bones that hang together are laid down at full
 * strength and made pale as one.
 */
import type { BoneId } from '../core/types.js';
import type { Vec2 } from '../core/vec2.js';
import { limbShape } from './body/limbs.js';
import { snapView, type ViewBone, type ViewSkeleton } from './camera.js';
import type { RenderContext } from './context.js';
import { arrivalAt } from './ellipse.js';
import { drawnLine } from './hand.js';
import { headOutline, headShape } from './head-shape.js';
import { el, group, type SvgNode } from './svg.js';

/** Something to paint, at a depth. Farther primitives go down first. */
export interface Primitive {
  readonly depth: number;
  /** Stable tiebreak so equal depths never reorder between runs. */
  readonly key: string;
  readonly node: SvgNode;
}

/** A mark on the paper that stands for these bones: one of them, or a pale piece of several. */
export interface BoneMark extends Primitive {
  readonly bones: readonly BoneId[];
}

/**
 * Farthest first. Ties break by code point, never by locale: every machine must
 * write the same bytes for the same pose.
 */
export const paintOrder = (a: Primitive, b: Primitive): number =>
  a.depth - b.depth || (a.key < b.key ? -1 : a.key > b.key ? 1 : 0);

const TRUNK_BONES: readonly BoneId[] = ['pelvis', 'spine', 'thorax', 'neck', 'clavicleL', 'clavicleR', 'hipL', 'hipR'];

export const trunkDepth = (skeleton: ViewSkeleton): number => {
  const depths = TRUNK_BONES.map((id) => skeleton.bones[id].depth);
  return snapView(depths.reduce((sum, d) => sum + d, 0) / depths.length);
};

/** A bone this far behind the trunk reads as "the far side" and is pale. */
const FAR_DEPTH = 0.02;

/**
 * Where the mark of a bone ends. The neck reaches to the outline of the head and no further: seen at a slant
 * the end of its bone lies inside the outline, and in a style with a small round head short of it.
 */
const markEnd = (bone: ViewBone, ctx: RenderContext): Vec2 => {
  const end = ctx.proj.p(bone.end);
  if (bone.id !== 'neck' || ctx.style.head.shape === 'none') return end;
  return arrivalAt(headOutline(headShape(ctx)), ctx.proj.p(bone.start), end);
};

/**
 * A bone, laid down as a pen mark. perfect-freehand gives back the OUTLINE of
 * the mark, so it is filled, not stroked - which is what a pen mark is. A style
 * with no hand in it (`hand: 0`) gets the old ruled line, stroked as before.
 */
const boneLine = (bone: ViewBone, colour: string, ctx: RenderContext): SvgNode => {
  const { proj, style } = ctx;
  const width = style.figure.strokeWidth * proj.s;
  const d = drawnLine(proj.p(bone.start), markEnd(bone, ctx), { hand: style.hand, width });

  return el('path', {
    'data-bone': bone.id,
    'data-side': bone.side,
    d,
    fill: style.hand > 0 ? colour : 'none',
    stroke: style.hand > 0 ? 'none' : colour,
    'stroke-width': style.hand > 0 ? undefined : width,
    'stroke-linecap': style.hand > 0 ? undefined : style.figure.lineCap,
  });
};

/** An arm or a leg has a shape in a style with a body. Everything else is a line. */
const drawnBone = (bone: ViewBone, ctx: RenderContext): SvgNode => {
  const { stroke, strokeLeft } = ctx.style.figure;
  const colour = bone.side === 'left' ? strokeLeft : stroke;
  return limbShape(bone, colour, ctx) ?? boneLine(bone, colour, ctx);
};

/**
 * The bones for which `belongs` holds, in pieces that hang together. The first bone of a piece is the one
 * nearest the pelvis, because in a rig parents come before their children.
 */
const connectedPieces = (skeleton: ViewSkeleton, belongs: (bone: ViewBone) => boolean): ViewBone[][] => {
  const pieceOf = new Map<BoneId, ViewBone[]>();
  const pieces: ViewBone[][] = [];
  for (const { id, parent } of skeleton.source.rig.bones) {
    const bone = skeleton.bones[id];
    if (!belongs(bone)) continue;
    const joined = parent === null ? undefined : pieceOf.get(parent);
    const piece = joined ?? [];
    if (joined === undefined) pieces.push(piece);
    piece.push(bone);
    pieceOf.set(id, piece);
  }
  return pieces;
};

/**
 * A pale piece is painted in one go, at the depth of its bone nearest the pelvis. Of all that is
 * not pale only the head can come between its bones, and the bone beside the head is mostly the one near the trunk.
 */
const palePiece = (piece: readonly ViewBone[], ctx: RenderContext): BoneMark[] =>
  piece.slice(0, 1).map(({ depth, id }) => {
    const marks = piece.map((bone): Primitive => ({ depth: bone.depth, key: bone.id, node: drawnBone(bone, ctx) }));
    const inOrder = marks.sort(paintOrder).map(({ node }) => node);
    const node = group({ opacity: ctx.style.figure.farOpacity }, inOrder);
    return { depth, key: id, node, bones: piece.map((bone) => bone.id) };
  });

/** Every bone but the one in the head. That one is no line: what shows it is the head itself (`head.ts`). */
export const boneMarks = (ctx: RenderContext): BoneMark[] => {
  const { skeleton, style } = ctx;
  const limit = trunkDepth(skeleton) - FAR_DEPTH;
  const isLine = (bone: ViewBone): boolean => bone.id !== 'head';
  const isPale = (bone: ViewBone): boolean => style.figure.farOpacity < 1 && bone.depth < limit;

  const full = Object.values(skeleton.bones).filter((bone) => isLine(bone) && !isPale(bone));
  const pale = connectedPieces(skeleton, (bone) => isLine(bone) && isPale(bone));
  return [
    ...full.map((bone): BoneMark => ({ depth: bone.depth, key: bone.id, node: drawnBone(bone, ctx), bones: [bone.id] })),
    ...pale.flatMap((piece) => palePiece(piece, ctx)),
  ];
};
