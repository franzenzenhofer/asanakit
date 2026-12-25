/**
 * The bones of the figure, as something to paint.
 *
 * Every bone is a pen mark of its own from joint to joint, with round ends, so two bones that meet lie
 * over each other there: no gap, and no corner that could be cut or grow a spike when a knee bends sharply.
 *
 * Bones far behind the trunk are pale. Paleness belongs to the limb and not to the bone: two half-transparent
 * marks would show a darker dot where they overlap. So the pale bones that hang together are laid down at full
 * strength and made pale as one.
 */
import type { BoneId } from '../core/types.js';
import { along, type Vec2 } from '../core/vec2.js';
import { snapView, type ViewBone, type ViewSkeleton } from './camera.js';
import type { RenderContext } from './context.js';
import { drawnLine } from './hand.js';
import { el, group, type SvgNode } from './svg.js';

/** Something to paint, at a depth. Farther primitives go down first. */
export interface Primitive {
  readonly depth: number;
  /** Stable tiebreak so equal depths never reorder between runs. */
  readonly key: string;
  readonly node: SvgNode;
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
 * How much of the bone in the head is drawn. The bone ends at the crown, and a mark that long would stand
 * out of the oval as a knob, because its round end reaches a little further. This much stays inside.
 */
const HEAD_MARK = 0.75;

const isInHead = (bone: ViewBone): boolean => bone.group === 'head';

const markEnd = (bone: ViewBone): Vec2 => (isInHead(bone) ? along(bone.start, bone.end, HEAD_MARK) : bone.end);

/**
 * A bone, laid down as a pen mark. perfect-freehand gives back the OUTLINE of
 * the mark, so it is filled, not stroked - which is what a pen mark is. A style
 * with no hand in it (`hand: 0`) gets the old ruled line, stroked as before.
 */
const boneLine = (bone: ViewBone, ctx: RenderContext): SvgNode => {
  const { proj, style } = ctx;
  const colour = bone.side === 'left' ? style.figure.strokeLeft : style.figure.stroke;
  const width = style.figure.strokeWidth * proj.s;
  const d = drawnLine(proj.p(bone.start), proj.p(markEnd(bone)), { hand: style.hand, width });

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
const palePiece = (piece: readonly ViewBone[], ctx: RenderContext): Primitive[] =>
  piece.slice(0, 1).map(({ depth, id }) => {
    const marks = piece.map((bone): Primitive => ({ depth: bone.depth, key: bone.id, node: boneLine(bone, ctx) }));
    const inOrder = marks.sort(paintOrder).map(({ node }) => node);
    return { depth, key: id, node: group({ opacity: ctx.style.figure.farOpacity }, inOrder) };
  });

export const bonePrimitives = (ctx: RenderContext): Primitive[] => {
  const { skeleton, style } = ctx;
  const limit = trunkDepth(skeleton) - FAR_DEPTH;
  const isPale = (bone: ViewBone): boolean => style.figure.farOpacity < 1 && bone.depth < limit;

  // The bone in the head lies under the skull and goes where the skull goes, so it is never part of a limb.
  const pale = [
    ...connectedPieces(skeleton, (bone) => isPale(bone) && !isInHead(bone)),
    ...connectedPieces(skeleton, (bone) => isPale(bone) && isInHead(bone)),
  ];

  const full = Object.values(skeleton.bones).filter((bone) => !isPale(bone));
  return [
    ...full.map((bone): Primitive => ({ depth: bone.depth, key: bone.id, node: boneLine(bone, ctx) })),
    ...pale.flatMap((piece) => palePiece(piece, ctx)),
  ];
};
