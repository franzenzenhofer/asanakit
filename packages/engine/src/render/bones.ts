/**
 * The bones of the figure, as something to paint.
 *
 * In a line figure every bone is a pen mark of its own from joint to joint, with round ends, so two bones that meet lie
 * over each other there: no gap, and no corner that could be cut or grow a spike when a knee bends sharply.
 * A style with a body gives the arms, the legs and the trunk a shape instead (`body/limbs.ts`, `body/trunk.ts`).
 *
 * Bones far behind the trunk are pale. Paleness belongs to the limb and not to the bone: two half-transparent
 * marks would show a darker dot where they overlap. So the pale bones that hang together are laid down at full
 * strength and made pale as one.
 */
import { bodyPoint, HEAD_RADII, OUTER_TOES } from '../core/body.js';
import type { BoneId } from '../core/types.js';
import type { Vec2 } from '../core/vec2.js';
import { limbShape } from './body/limbs.js';
import { trunkShape } from './body/trunk.js';
import { snapView, type ViewBone, type ViewSkeleton } from './camera.js';
import type { RenderContext } from './context.js';
import { arrivalAt } from './ellipse.js';
import { drawnLine } from './hand.js';
import { headOutline, headShape } from './head-shape.js';
import { pictureProjector } from './in-picture.js';
import { el, group, type SvgNode } from './svg.js';

/** Something to paint, at a depth. Farther primitives go down first. */
export interface Primitive {
  readonly depth: number;
  /** Orders marks of one depth. */
  readonly key: string;
  readonly node: SvgNode;
}

/** A mark on the paper that stands for these bones: one of them, or a pale piece of several. */
export interface BoneMark extends Primitive {
  readonly bones: readonly BoneId[];
}

/**
 * Marks closer to each other than this, in statures, are equally far away: ten times what the rounding of an angle in a
 * file can move them, and a fiftieth of a millimetre on a person.
 */
const SAME_DEPTH = 1e-5;

const byKey = (a: Primitive, b: Primitive): number => (a.key < b.key ? -1 : a.key > b.key ? 1 : 0);

/**
 * Farthest first. Marks that are equally far away are in the order of their keys, or the dust of the last digit would
 * say which leg crosses over the other. By code point, never by locale: every machine must write the same bytes for the
 * same pose. The marks are compared with their neighbours and not put on a grid, whose edges could part two equal ones.
 */
export const inPaintOrder = <Mark extends Primitive>(marks: readonly Mark[]): Mark[] => {
  const layers: Mark[][] = [];
  for (const mark of [...marks].sort((a, b) => a.depth - b.depth)) {
    const layer = layers.at(-1);
    const nearest = layer?.at(-1);
    if (layer === undefined || nearest === undefined || mark.depth - nearest.depth > SAME_DEPTH) layers.push([mark]);
    else layer.push(mark);
  }
  return layers.flatMap((layer) => layer.sort(byKey));
};

const TRUNK_BONES: readonly BoneId[] = ['pelvis', 'spine', 'thorax', 'neck', 'clavicleL', 'clavicleR', 'hipL', 'hipR'];

export const trunkDepth = (skeleton: ViewSkeleton): number => {
  const depths = TRUNK_BONES.map((id) => skeleton.bones[id].depth);
  return snapView(depths.reduce((sum, d) => sum + d, 0) / depths.length);
};

/** Nearer than the trunk by less than anything that can be seen, and by enough not to count as equally far away. */
const JUST_IN_FRONT = 2 * SAME_DEPTH;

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

/** A bone this far behind the trunk reads as "the far side" and is pale. */
const FAR_DEPTH = 0.02;

/**
 * Where the mark of a bone ends. The neck reaches to the outline of the head and no further: seen at a slant
 * the end of its bone lies inside the outline, and in a style with a small round head short of it. The stroke of a
 * foot ends at the outer toes, which are in sight from the front too.
 */
const markEnd = (bone: ViewBone, ctx: RenderContext): Vec2 => {
  if (bone.id === 'footL' || bone.id === 'footR') {
    const { bones, scale } = ctx.skeleton.source;
    return pictureProjector(ctx)(bodyPoint(bones[bone.id], OUTER_TOES, scale));
  }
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

/** An arm or a leg has a shape in a style with a body. In a line figure every bone is a line. */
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
    const inOrder = inPaintOrder(marks).map(({ node }) => node);
    const node = group({ opacity: ctx.style.figure.farOpacity }, inOrder);
    return { depth, key: id, node, bones: piece.map((bone) => bone.id) };
  });

/** Behind the name of every bone, so at one depth the trunk covers the arms as it covers the legs. */
const TRUNK_KEY = '~torso';

/** In a style with a body one mark stands for all bones of the trunk. */
const trunkMark = (ctx: RenderContext): BoneMark => ({
  depth: trunkDepth(ctx.skeleton),
  key: TRUNK_KEY,
  node: trunkShape(ctx),
  bones: TRUNK_BONES,
});

/** Every bone but the one in the head. That one is no line: what shows it is the head itself (`head.ts`). */
export const boneMarks = (ctx: RenderContext): BoneMark[] => {
  const { skeleton, style } = ctx;
  const limit = trunkDepth(skeleton) - FAR_DEPTH;
  const hasBody = style.figure.body !== 'line';
  const isOwnMark = ({ id }: ViewBone): boolean => id !== 'head' && !(hasBody && TRUNK_BONES.includes(id));
  const isPale = (bone: ViewBone): boolean => style.figure.farOpacity < 1 && bone.depth < limit;

  const full = Object.values(skeleton.bones).filter((bone) => isOwnMark(bone) && !isPale(bone));
  const pale = connectedPieces(skeleton, (bone) => isOwnMark(bone) && isPale(bone));
  return [
    ...full.map((bone): BoneMark => ({ depth: bone.depth, key: bone.id, node: drawnBone(bone, ctx), bones: [bone.id] })),
    ...pale.flatMap((piece) => palePiece(piece, ctx)),
    ...(hasBody ? [trunkMark(ctx)] : []),
  ];
};
