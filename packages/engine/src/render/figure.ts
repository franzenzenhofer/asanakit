import { HEAD_RADII } from '../core/body.js';
import { headFrame } from '../core/head.js';
import { add3, scale3 } from '../core/vec3.js';
import type { Prop } from '../format/schema.js';
import { boneMarks, headDepth, HEAD_KEY } from './bones.js';
import type { RenderContext } from './context.js';
import { renderHead } from './head.js';
import { type HeadCrossing, headCrossings } from './head-crossings.js';
import { jointMarks } from './joints.js';
import { inPaintOrder, type Mark, type Primitive, withProps } from './paint-order.js';
import { propMarks } from './props.js';
import { group, type SvgNode } from './svg.js';

const headMark = (ctx: RenderContext, crossings: readonly HeadCrossing[]): Primitive[] => {
  const node = renderHead(ctx, crossings);
  if (node === null) return [];
  const { source, scale } = ctx.skeleton;
  const { centre, left } = headFrame(source);
  const ear = scale3(left, HEAD_RADII.side * scale);
  const { start, end } = source.bones.head;
  const lines = [[start, end], [add3(centre, ear), add3(centre, scale3(ear, -1))]] as const;
  return [{ depth: headDepth(ctx), key: HEAD_KEY, node, lines }];
};

/** What the figure stands on or in front of, and the figure with everything that is between its parts or before it. */
export interface FigureLayers {
  readonly behind: SvgNode | null;
  readonly figure: SvgNode;
}

/**
 * Everything that has a place in the room, in one order: the bones or the shapes of the body, the head, the joints
 * and the props. So any viewpoint reads as a body among things rather than a tangle.
 */
export const renderFigure = (ctx: RenderContext, props: readonly Prop[]): FigureLayers => {
  const crossings = headCrossings(ctx);
  const marks = boneMarks(ctx, crossings);
  const body = inPaintOrder([...marks, ...jointMarks(ctx, marks), ...headMark(ctx, crossings)]);
  const furniture = propMarks(ctx, props, { marks: body, bones: marks.filter(({ isGone }) => isGone !== true).flatMap(({ bones }) => bones) });
  const painted = withProps(furniture, body);

  const isBody = new Set<Mark>(body);
  const first = painted.findIndex((mark) => isBody.has(mark));
  const nodes = painted.map(({ node }) => node);
  return {
    behind: first === 0 ? null : group({ 'data-layer': 'props' }, nodes.slice(0, first)),
    figure: group({ 'data-layer': 'figure' }, nodes.slice(first)),
  };
};
