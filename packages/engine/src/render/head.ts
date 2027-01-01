/**
 * A head that is looking somewhere.
 *
 * A drawn figure gets no face - no eyes, no smile, and no nose either: a nose
 * stuck on a stick figure reads as a mistake, not as a mark.
 *
 * What says which way the head is looking is the BACK of it, greyed, and the shape of that grey is the
 * moon's. Face-on, no shade; in profile, exactly half; facing away, the whole head. It is the back of a body
 * in space (`head-shape.ts`), so it is right from above and from below as well.
 */
import type { RenderContext } from './context.js';
import { ellipsePath, type Ellipse } from './ellipse.js';
import { drawnAlong, drawnEllipse, ring } from './hand.js';
import type { Vec2 } from '../core/vec2.js';
import { clearOfLimbs, type HeadCrossing } from './head-crossings.js';
import { backOfHead, headOutline, headShape, type HeadShape } from './head-shape.js';
import type { Edge } from './lifted-mark.js';
import { CLOSE, polyline } from './path.js';
import { el, group, type SvgNode } from './svg.js';

/** The paper the head is drawn on. A ruler draws its outline in the same stroke; a pen mark is a shape of its own. */
const paper = (outline: Ellipse, { style, proj }: RenderContext, line: 'stroke' | 'none'): SvgNode =>
  el('path', {
    'data-part': 'head',
    d: ellipsePath(outline),
    fill: style.head.fill,
    stroke: line === 'stroke' ? style.head.stroke : 'none',
    'stroke-width': line === 'stroke' ? style.head.strokeWidth * proj.s : undefined,
  });

/** Drawn, not struck with a compass: a skull on paper is round the way a drawn skull is round, which is nearly. */
const rim = (outline: Ellipse, clear: readonly (readonly Edge[])[], { style, proj }: RenderContext): SvgNode =>
  el('path', {
    'data-part': 'head-rim',
    d: drawnEllipse(outline, { hand: style.hand, width: style.head.strokeWidth * proj.s }, clear),
    fill: style.head.stroke,
    stroke: 'none',
  });

const wholeShade = (shape: HeadShape): string => {
  const back = backOfHead(shape);
  return back.length === 0 ? '' : polyline(back) + CLOSE;
};

const shade = (d: string, { style }: RenderContext): SvgNode[] => {
  if (d === '' || style.head.shadeOpacity <= 0) return [];
  return [
    el('path', {
      'data-part': 'occiput',
      d,
      fill: style.head.shade,
      opacity: style.head.shadeOpacity,
      stroke: 'none',
    }),
  ];
};

/**
 * The head: its paper, its outline and the shade over the back of it. One group, one depth - they are the
 * same object, and nothing ever sorts between them. It stands for the head bone, which has no line.
 * Where a limb of a line figure runs over it, the outline stops beside the limb. A filled head has the path `seen` for what is seen of its shade.
 */
export const renderHead = (ctx: RenderContext, crossings: readonly HeadCrossing[], seen: string | null): SvgNode | null => {
  const { style } = ctx;
  if (style.head.shape === 'none') return null;
  const shape = headShape(ctx);
  const outline = headOutline(shape);
  const clear = clearOfLimbs(crossings, ctx);
  const isOneStroke = style.hand <= 0 && clear.length === 0;
  const line = isOneStroke ? [] : [rim(outline, clear, ctx)];
  return group({ 'data-bone': 'head' }, [paper(outline, ctx, isOneStroke ? 'stroke' : 'none'), ...line, ...shade(seen ?? wholeShade(shape), ctx)]);
};

/** What lies inside the line round the head: its paper and the shade. */
export const headPaper = (ctx: RenderContext): SvgNode[] => {
  const shape = headShape(ctx);
  const inside = el('path', { 'data-part': 'head', d: ellipsePath(headOutline(shape)), fill: ctx.style.head.fill, stroke: 'none' });
  return [inside, ...shade(wholeShade(shape), ctx)];
};

/** The line round the head, as the points the hand goes along. */
export const ringOfHead = (ctx: RenderContext): Vec2[] => ring(headOutline(headShape(ctx)), ctx.style.hand);

/** The line round the head alone, all of it or the stretches of it that are seen. */
export const headRim = (ctx: RenderContext, stretches: readonly (readonly Vec2[])[] | null): SvgNode[] => {
  const { style: { hand, head }, proj } = ctx;
  const ink = { hand, width: head.strokeWidth * proj.s };
  const d = stretches === null ? drawnEllipse(headOutline(headShape(ctx)), ink) : stretches.map((points) => drawnAlong(points, ink)).join('');
  // A stretch that a ruler draws is a bare line. Everything else is the shape of its own ink.
  const isRuled = hand <= 0 && stretches !== null;
  return [el('path', {
    'data-part': 'head-rim', d, fill: isRuled ? 'none' : head.stroke, stroke: isRuled ? head.stroke : 'none', 'stroke-width': isRuled ? ink.width : undefined,
  })];
};
