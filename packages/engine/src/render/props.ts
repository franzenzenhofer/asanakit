/**
 * Props in the picture. Furniture stands in the world, not on the body: its shapes come in world space from
 * `props/registry.ts` and go through the camera here. Nothing in this file knows what a mat or a block is.
 */
import { boundsOfPoints } from '../core/bounds.js';
import type { Bounds } from '../core/types.js';
import type { Vec2 } from '../core/vec2.js';
import type { Vec3 } from '../core/vec3.js';
import type { Prop } from '../format/schema.js';
import { type FlatProp, isFlat } from '../props/flat.js';
import { boxFaces, cylinderEnds, type Face, type Primitive } from '../props/primitives.js';
import { propShapes, type SolidProp } from '../props/registry.js';
import { viewProjector, type ViewSkeleton } from './camera.js';
import type { RenderContext } from './context.js';
import { flatLine } from './flat-props.js';
import { drawnPolygon, type Ink, type PenLine } from './hand.js';
import { edgesOf, hidingOf } from './hiding.js';
import type { PropMark } from './paint-order.js';
import { CLOSE, polyline } from './path.js';
import { silhouette } from './silhouette.js';
import { el, group, type SvgNode } from './svg.js';

type Project = (point: Vec3) => Vec3;

const inPicture = (points: readonly Vec3[], project: Project): Vec2[] =>
  points.map((point): Vec2 => {
    const [x, y] = project(point);
    return [x, y];
  });

/** The faces that are turned toward the camera. */
const facing = (faces: readonly Face[], project: Project): PenLine[] =>
  faces
    .filter((face) => project(face.normal)[2] > 0)
    .map((face) => ({ points: inPicture(face.corners, project), closed: true }));

/** What the camera sees of one shape. The faces of a box never overlap. A cylinder is its outline and the end one sees. */
const projected = (shape: Primitive, project: Project): PenLine[] => {
  switch (shape.kind) {
    case 'polygon':
      return [{ points: inPicture(shape.corners, project), closed: true }];
    case 'polyline':
      return [{ points: inPicture(shape.points, project), closed: false }];
    case 'box':
      return facing(boxFaces(shape), project);
    case 'cylinder': {
      const ends = cylinderEnds(shape);
      const outline = silhouette(ends.flatMap((end) => inPicture(end.corners, project)));
      return [{ points: outline, closed: true }, ...facing(ends, project)];
    }
  }
};

const shapesOf = (prop: SolidProp, skeleton: ViewSkeleton): readonly Primitive[] => propShapes(prop, skeleton.source).drawn;

const linesOf = (prop: Prop, skeleton: ViewSkeleton): PenLine[] => {
  if (isFlat(prop)) return [{ points: flatLine(prop, skeleton), closed: false }];
  const project = viewProjector(skeleton.camera);
  return shapesOf(prop, skeleton).flatMap((shape) => projected(shape, project));
};

export const propsBounds = (props: readonly Prop[], skeleton: ViewSkeleton): Bounds | null => {
  const lines = props.flatMap((prop) => linesOf(prop, skeleton));
  return lines.length === 0 ? null : boundsOfPoints(lines.flatMap((line) => line.points));
};

/**
 * The furniture is drawn with the same pen as the body. When there is a hand in the line, a pen mark is an ink SHAPE
 * and is filled; when there is not, it is bare geometry and is stroked.
 */
const paint = (ink: Ink, colour: string, fill: string): Record<string, string | number> =>
  ink.hand > 0
    ? { fill: colour, stroke: 'none' }
    : { fill, stroke: colour, 'stroke-width': ink.width, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' };

/** In the picture and not only in the camera's view. */
const placed = ({ points, closed }: PenLine, { proj }: RenderContext): PenLine => ({ points: points.map((point) => proj.p(point)), closed });

const drawShape = (type: Prop['type'], lines: readonly PenLine[], ctx: RenderContext): SvgNode => {
  const { proj, style } = ctx;
  const ink: Ink = { hand: style.hand, width: style.props.strokeWidth * proj.s };
  const isArea = lines.every((line) => line.closed);
  return el('path', {
    'data-prop': type,
    d: lines.map((line) => drawnPolygon(placed(line, ctx), ink)).join(''),
    ...paint(ink, style.props.stroke, isArea ? style.props.fill : 'none'),
  });
};

/**
 * A pen draws the edges of a block and nothing between them. A block is not made of wire, so its faces are paper that covers
 * what is behind it, like the paper inside the head.
 */
const paperInside = (lines: readonly PenLine[], ctx: RenderContext): SvgNode =>
  el('path', {
    'data-part': 'prop-inside',
    d: lines.map((line) => polyline(placed(line, ctx).points) + CLOSE).join(''),
    fill: ctx.style.background,
  });

const markOf = (type: Prop['type'], shape: Primitive, ctx: RenderContext): PropMark => {
  const project = viewProjector(ctx.skeleton.camera);
  const lines = projected(shape, project);
  const drawn = drawShape(type, lines, ctx);
  const isSolid = shape.kind === 'box' || shape.kind === 'cylinder';
  return {
    node: isSolid && ctx.style.hand > 0 ? group({}, [paperInside(lines, ctx), drawn]) : drawn,
    lines: edgesOf(shape),
    hides: hidingOf(shape, project),
  };
};

/** The lines in the picture plane have no place in the room, so they hide nothing and stay behind the figure. */
const flatMark = (prop: FlatProp, ctx: RenderContext): PropMark =>
  ({ node: drawShape(prop.type, linesOf(prop, ctx.skeleton), ctx), lines: [], hides: () => false });

/** One mark for each shape of each prop. */
export const propMarks = (ctx: RenderContext, props: readonly Prop[]): PropMark[] =>
  props.flatMap((prop) =>
    isFlat(prop) ? [flatMark(prop, ctx)] : shapesOf(prop, ctx.skeleton).map((shape) => markOf(prop.type, shape, ctx)));
