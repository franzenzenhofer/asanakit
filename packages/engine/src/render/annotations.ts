/** The annotations of a pose: how much room they need, and how they are drawn. */
import { boundsOfPoints } from '../core/bounds.js';
import type { Bounds } from '../core/types.js';
import type { Vec2 } from '../core/vec2.js';
import type { Annotation } from '../format/schema.js';
import { type Mark, marksOf } from './annotation-marks.js';
import { type PlacedText, textBounds } from './annotation-text.js';
import type { ViewSkeleton } from './camera.js';
import type { RenderContext } from './context.js';
import { atDrawnJoints } from './line-joints.js';
import { CLOSE, moveTo, polyline, quadraticTo } from './path.js';
import { padBounds, unionBounds } from './project.js';
import type { Style } from './styles.js';
import { el, group, num, type SvgNode } from './svg.js';
import { drawText, LINE_STEP } from './text.js';

/** The points of a quadratic curve that reach furthest: its ends, and where it turns back in x or in y. */
const curvePoints = (from: Vec2, control: Vec2, to: Vec2): Vec2[] => {
  const on = (t: number, axis: 0 | 1): number =>
    (1 - t) ** 2 * from[axis] + 2 * t * (1 - t) * control[axis] + t ** 2 * to[axis];
  const turns = ([0, 1] as const)
    .map((axis) => (from[axis] - control[axis]) / (from[axis] - 2 * control[axis] + to[axis]))
    .filter((t) => t > 0 && t < 1);
  return [from, to, ...turns.map((t): Vec2 => [on(t, 0), on(t, 1)])];
};

const boundsOfMark = (mark: Mark, { annotation: { strokeWidth } }: Style): Bounds => {
  switch (mark.kind) {
    case 'line':
      return padBounds(boundsOfPoints([mark.from, mark.to]), strokeWidth / 2);
    case 'arc':
      return padBounds(boundsOfPoints(mark.points), strokeWidth / 2);
    case 'curve':
      return padBounds(boundsOfPoints(curvePoints(mark.from, mark.control, mark.to)), strokeWidth / 2);
    case 'head':
      return boundsOfPoints(mark.corners);
    case 'dot':
      return padBounds(boundsOfPoints([mark.at]), mark.radius);
    case 'text':
      return textBounds(mark.text);
  }
};

/** What the annotations need of the picture. A plumb line takes the height there is, and needs only the one of its text. */
export const annotationsBounds = (annotations: readonly Annotation[], skeleton: ViewSkeleton, style: Style): Bounds | null =>
  annotations
    .flatMap((a) => marksOf(a, { skeleton: atDrawnJoints(skeleton, style), style, upright: skeleton.bounds }))
    .map((mark) => boundsOfMark(mark, style))
    .reduce<Bounds | null>((all, bounds) => (all === null ? bounds : unionBounds(all, bounds)), null);

type StrokeAttrs = Record<string, string | number | undefined>;

const strokeAttrs = ({ proj, style: { annotation } }: RenderContext, color: string | undefined): StrokeAttrs => ({
  stroke: color ?? annotation.stroke,
  'stroke-width': annotation.strokeWidth * proj.s,
  fill: 'none',
});

const dashes = ({ proj, style }: RenderContext): string =>
  style.annotation.dash.split(' ').map((length) => num(Number(length) * proj.s)).join(' ');

const drawWords = ({ block, at, anchor }: PlacedText, ctx: RenderContext, color: string | undefined): SvgNode[] => {
  const { proj, style: { annotation } } = ctx;
  const size = block.size * proj.s;
  const [x, y] = proj.p(at);
  // `dominant-baseline` puts the middle of each line where its baseline would be.
  const firstLine = y - ((block.lines.length - 1) * size * LINE_STEP) / 2;
  const lines = block.lines.map((line) => ({ ...line, dy: line.dy * proj.s }));
  return drawText({ ...block, size, lines }, [x, firstLine], {
    fill: color ?? annotation.color,
    'font-family': annotation.fontFamily,
    'dominant-baseline': 'middle',
    'text-anchor': anchor === 'start' ? undefined : anchor,
  });
};

const drawMark = (mark: Mark, ctx: RenderContext, color: string | undefined): SvgNode[] => {
  const { proj, style: { annotation: { accent } } } = ctx;
  switch (mark.kind) {
    case 'line': {
      const [[x1, y1], [x2, y2]] = [proj.p(mark.from), proj.p(mark.to)];
      const dash = mark.dashed ? { 'stroke-dasharray': dashes(ctx) } : {};
      return [el('line', { x1, y1, x2, y2, ...strokeAttrs(ctx, color), ...dash })];
    }
    case 'arc':
      return [el('path', { d: polyline(mark.points.map(proj.p)), ...strokeAttrs(ctx, color) })];
    case 'curve': {
      const d = moveTo(proj.p(mark.from)) + quadraticTo(proj.p(mark.control), proj.p(mark.to));
      return [el('path', { d, ...strokeAttrs(ctx, color) })];
    }
    case 'head':
      // Drawn in place: an SVG marker would need an id, and two pictures on one page must not share one.
      return [el('path', { 'data-part': 'arrowhead', d: polyline(mark.corners.map(proj.p)) + CLOSE, fill: color ?? accent })];
    case 'dot': {
      const [cx, cy] = proj.p(mark.at);
      return [el('circle', { cx, cy, r: mark.radius * proj.s, fill: color ?? accent })];
    }
    case 'text':
      return drawWords(mark.text, ctx, color);
  }
};

export const renderAnnotations = (ctx: RenderContext, annotations: readonly Annotation[]): SvgNode | null => {
  if (annotations.length === 0) return null;
  const { style, upright } = ctx;
  const skeleton = atDrawnJoints(ctx.skeleton, style);
  const nodes = annotations.map((a) =>
    group(
      { 'data-annotation': a.type, 'data-joint': a.type === 'angle' ? a.at : undefined },
      marksOf(a, { skeleton, style, upright }).flatMap((mark) => drawMark(mark, ctx, a.color)),
    ));
  return group({ 'data-layer': 'annotations' }, nodes);
};
