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
import { backOfHead, headOutline, headShape, type HeadShape } from './head-shape.js';
import { CLOSE, polyline } from './path.js';
import { el, group, type SvgNode } from './svg.js';

/** The paper the head is drawn on. A ruler draws its outline in the same stroke; a pen mark is a shape of its own. */
const paper = (outline: Ellipse, { style, proj }: RenderContext): SvgNode => {
  const isRuled = style.hand <= 0;
  return el('path', {
    'data-part': 'head',
    d: ellipsePath(outline),
    fill: style.head.fill,
    stroke: isRuled ? style.head.stroke : 'none',
    'stroke-width': isRuled ? style.head.strokeWidth * proj.s : undefined,
  });
};

/** Drawn, not struck with a compass: a skull on paper is round the way a drawn skull is round, which is nearly. */
const rim = (outline: Ellipse, { style, proj }: RenderContext): SvgNode[] =>
  style.hand <= 0
    ? []
    : [
        el('path', {
          'data-part': 'head-rim',
          d: drawnEllipse(outline, { hand: style.hand, width: style.head.strokeWidth * proj.s }),
          fill: style.head.stroke,
          stroke: 'none',
        }),
      ];

const shade = (shape: HeadShape, { style }: RenderContext): SvgNode[] => {
  const back = backOfHead(shape);
  if (back.length === 0 || style.head.shadeOpacity <= 0) return [];
  return [
    el('path', {
      'data-part': 'occiput',
      d: polyline(back) + CLOSE,
      fill: style.head.shade,
      opacity: style.head.shadeOpacity,
      stroke: 'none',
    }),
  ];
};

/**
 * The head: its paper, its outline and the shade over the back of it. One group, one depth - they are the
 * same object, and nothing ever sorts between them. It stands for the head bone, which has no line.
 */
export const renderHead = (ctx: RenderContext): SvgNode | null => {
  if (ctx.style.head.shape === 'none') return null;
  const shape = headShape(ctx);
  const outline = headOutline(shape);
  return group({ 'data-bone': 'head' }, [paper(outline, ctx), ...rim(outline, ctx), ...shade(shape, ctx)]);
};

/** What lies inside the line round the head: its paper and the shade. */
export const headPaper = (ctx: RenderContext): SvgNode[] => {
  const shape = headShape(ctx);
  const inside = el('path', { 'data-part': 'head', d: ellipsePath(headOutline(shape)), fill: ctx.style.head.fill, stroke: 'none' });
  return [inside, ...shade(shape, ctx)];
};

/** The line round the head, as the points the hand goes along. */
export const ringOfHead = (ctx: RenderContext): Vec2[] => ring(headOutline(headShape(ctx)), ctx.style.hand);

/** The line round the head alone, all of it or the stretches of it that are seen. */
export const headRim = (ctx: RenderContext, stretches: readonly (readonly Vec2[])[] | null): SvgNode[] => {
  const { style: { hand, head }, proj } = ctx;
  const ink = { hand, width: head.strokeWidth * proj.s };
  const d = stretches === null ? drawnEllipse(headOutline(headShape(ctx)), ink) : stretches.map((points) => drawnAlong(points, ink)).join('');
  const isRuled = hand <= 0;
  return [el('path', {
    'data-part': 'head-rim', d, fill: isRuled ? 'none' : head.stroke, stroke: isRuled ? head.stroke : 'none', 'stroke-width': isRuled ? ink.width : undefined,
  })];
};
