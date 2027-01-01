/**
 * The body as an outline. First the paper of every part goes down, which hides what stands behind the figure, then the
 * muscles, and at last the lines. Each line ends exactly where its part goes behind something (`contour.ts`), so nothing has
 * to be laid over a line and no line can look out from under something.
 */
import type { BoneId } from '../../core/types.js';
import type { Vec2 } from '../../core/vec2.js';
import type { RenderContext } from '../context.js';
import { headDepth, TRUNK_BONES, trunkDepth } from '../depths.js';
import { headPaper, headRim } from '../head.js';
import { jointDots } from '../joints.js';
import { type Deep, inPaintOrder, type Mark, type Segment } from '../paint-order.js';
import { CLOSE, polyline } from '../path.js';
import { el, group, type SvgNode } from '../svg.js';
import { contourLines } from './contour.js';
import { visibleMuscles } from './muscle-patches.js';
import { type BodyPart, bodyParts, passageThrough } from './part.js';
import { precedenceIn } from './precedence.js';
import { headOpenings } from './rim.js';
import { smoothPath } from './smooth-path.js';
import type { PartLines } from './strand.js';
import type { Scene } from './visibility.js';

const bonesOf = ({ id }: BodyPart): readonly BoneId[] => (id === 'torso' ? TRUNK_BONES : [id]);

/** Where a part is in the room, for the props that may hide it. */
const segmentsOf = (part: BodyPart, { skeleton: { source } }: RenderContext): Segment[] =>
  bonesOf(part).map((id) => [source.bones[id].start, source.bones[id].end]);

const depthOf = ({ id }: BodyPart, ctx: RenderContext): number => {
  if (id === 'torso') return trunkDepth(ctx.skeleton);
  return id === 'head' ? headDepth(ctx) : ctx.skeleton.bones[id].depth;
};

/** From the farthest to the nearest. Behind the name of every bone, so at one depth the trunk is the nearer one. */
const inOrder = (parts: readonly BodyPart[], ctx: RenderContext): BodyPart[] =>
  inPaintOrder(parts.map((part): Deep & { readonly part: BodyPart } =>
    ({ part, depth: depthOf(part, ctx), key: part.id === 'torso' ? '~torso' : part.id }))).map(({ part }) => part);

const paperOf = (part: BodyPart, { style }: RenderContext): SvgNode =>
  el('path', {
    'data-part': part.id === 'torso' ? 'torso-inside' : 'limb-inside',
    d: part.pieces.map(({ corners }) => polyline(corners) + CLOSE).join(''),
    fill: style.background,
  });

/** The line of a part as one path. A part that is hidden as a whole has an empty one, so that every part can be found in the picture. */
const lineOf = ({ id, side }: BodyPart, lines: readonly PartLines[], { style: { figure }, proj }: RenderContext): SvgNode => {
  const strands = lines.find(({ part }) => part === id)?.strands ?? [];
  return el('path', {
    ...(id === 'torso' ? { 'data-part': 'torso' } : { 'data-bone': id, 'data-side': side }),
    d: strands.map(({ points }) => smoothPath(points)).join(''),
    fill: 'none',
    stroke: side === 'left' ? figure.strokeLeft : figure.stroke,
    'stroke-width': figure.strokeWidth * proj.s,
    'stroke-linecap': 'round',
    'stroke-linejoin': 'round',
  });
};

/** The paper of the head lies over the parts behind it, because its shade would be seen through theirs. */
const papersOf = (parts: readonly BodyPart[], { precedence }: Scene, ctx: RenderContext): (readonly [BodyPart, SvgNode])[] => {
  const head = parts.find(({ id }) => id === 'head');
  const others = parts.filter((part) => part !== head);
  if (head === undefined) return others.map((part) => [part, paperOf(part, ctx)]);
  const isOverHead = (part: BodyPart): boolean => precedence(part, head) > 0;
  return [
    ...others.filter((part) => !isOverHead(part)).map((part) => [part, paperOf(part, ctx)] as const),
    [head, group({ 'data-bone': 'head' }, headPaper(ctx))],
    ...others.filter(isOverHead).map((part) => [part, paperOf(part, ctx)] as const),
  ];
};

/** The order of the lines. That of the head ends where a part lies over it, and its end goes under the line of that part. */
const headUnderLimbs = (parts: readonly BodyPart[], { precedence }: Scene): BodyPart[] => {
  const head = parts.find(({ id }) => id === 'head');
  if (head === undefined) return [...parts];
  const isOver = (part: BodyPart): boolean => part !== head && precedence(part, head) > 0;
  return [...parts.filter((part) => part !== head && !isOver(part)), head, ...parts.filter(isOver)];
};

/** Whether another part than those of these bones lies over a place on them. */
const hiddenIn = ({ parts, precedence }: Scene) => ([x, y]: Vec2, meeting: readonly BoneId[]): boolean => {
  const own = parts.filter((part) => bonesOf(part).some((bone) => meeting.includes(bone)));
  return parts.some((part) => !own.includes(part) && own.every((mine) => precedence(part, mine) > 0) && passageThrough(part, x, y) !== null);
};

/** Everything of an outlined body in the order it goes down. */
export const outlinedBody = (ctx: RenderContext): Mark[] => {
  const parts = inOrder(bodyParts(ctx), ctx);
  const { figure } = ctx.style;
  const scene: Scene = { parts, precedence: precedenceIn(parts, ctx), unit: ctx.proj.s, line: figure.strokeWidth * ctx.proj.s };
  const lines = contourLines(scene);
  const markOf = ([part, node]: readonly [BodyPart, SvgNode]): Mark => ({ node, lines: segmentsOf(part, ctx) });
  const pen = (part: BodyPart): SvgNode =>
    part.id === 'head' ? group({ 'data-bone': 'head' }, headRim(ctx, headOpenings(part, scene, ctx))) : lineOf(part, lines, ctx);
  return [
    ...papersOf(parts, scene, ctx).map(markOf),
    ...visibleMuscles(scene, lines, ctx).map(({ part, node }) => markOf([part, node])),
    ...headUnderLimbs(parts, scene).map((part) => markOf([part, pen(part)])),
    ...jointDots(ctx, hiddenIn(scene)),
  ];
};
