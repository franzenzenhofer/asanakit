/**
 * Props in the picture. Furniture stands in the world, not on the body: its shapes come in world space from
 * `props/registry.ts` and go through the camera here. Nothing in this file knows what a mat or a block is.
 */
import { boundsOfPoints } from '../core/bounds.js';
import type { BoneId, Bounds } from '../core/types.js';
import { dist, type Vec2 } from '../core/vec2.js';
import type { Vec3 } from '../core/vec3.js';
import type { Prop } from '../format/schema.js';
import { boxFaces, cylinderEnds, type Face, type Primitive } from '../props/primitives.js';
import { propShapes } from '../props/registry.js';
import type { Outline } from './body/convex.js';
import { bodyOutlines } from './body/parts.js';
import { viewProjector, type ViewSkeleton } from './camera.js';
import type { RenderContext } from './context.js';
import { drawnPolygon, type Ink, type PenLine, strayOf } from './hand.js';
import { besideOf, edgesOf, hidingOf } from './hiding.js';
import type { Mark, PropMark } from './paint-order.js';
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

/** The outline of a piece of floor or wall. Seen along its plane it is one line, and the pen draws that line once. */
const outlineOf = (corners: readonly Vec3[], project: Project): PenLine => {
  const points = silhouette(inPicture(corners, project));
  return { points, closed: points.length > 2 };
};

/** What the camera sees of one shape. The faces of a box never overlap. A cylinder is its outline and the end one sees. */
const projected = (shape: Primitive, project: Project): PenLine[] => {
  switch (shape.kind) {
    case 'polygon':
      return [{ points: inPicture(shape.corners, project), closed: true }];
    case 'surface':
      return [outlineOf(shape.corners, project)];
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

/** In statures past the outermost joints: half a head beyond the skull, or beyond the hand or the knee that is farthest out. */
const FLOOR_BEYOND = 0.12;

/**
 * A mat that is seen along its plane is the line of the floor, and a floor does not end under an arm: the line goes on past the whole
 * figure on both sides. It stays inside the picture, so no figure is drawn smaller for it.
 */
const asFloor = (line: PenLine, { skeleton: { bounds, scale }, proj, style, width }: RenderContext): PenLine => {
  const [[left, y], [right]] = [...line.points].sort((a, b) => a[0] - b[0]) as [Vec2, Vec2];
  const pen = style.props.strokeWidth * scale * proj.s;
  const [first, last] = [proj.back([pen, 0])[0], proj.back([width - pen, 0])[0]];
  const [from, to] = [Math.max(bounds.minX - FLOOR_BEYOND * scale, first), Math.min(bounds.maxX + FLOOR_BEYOND * scale, last)];
  return { points: [[Math.min(left, from), y], [Math.max(right, to), y]], closed: false };
};

const shapesOf = (prop: Prop, skeleton: ViewSkeleton): readonly Primitive[] => propShapes(prop, skeleton.source).drawn;

const linesOf = (prop: Prop, skeleton: ViewSkeleton): PenLine[] => {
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

/** A shape in the room and what the camera sees of it. */
interface SeenShape {
  readonly shape: Primitive;
  readonly lines: readonly PenLine[];
}

/** A cord has nothing inside its line, and a filled floor or wall would cover the figure. */
const isFilled = ({ kind }: Primitive): boolean => kind !== 'polyline' && kind !== 'surface';

/** How far the points of a closed line lie apart across its length, and the two ends of that length. */
const lengthwise = (points: readonly Vec2[]): { readonly ends: readonly [Vec2, Vec2]; readonly across: number } => {
  const pairs = points.flatMap((a, i) => points.slice(i + 1).map((b) => [a, b] as const));
  const ends = pairs.reduce((longest, pair) => (dist(...pair) > dist(...longest) ? pair : longest));
  const [[ax, ay], [bx, by]] = ends;
  const length = Math.max(dist(...ends), Number.MIN_VALUE);
  const aside = points.map(([x, y]) => ((bx - ax) * (y - ay) - (by - ay) * (x - ax)) / length);
  return { ends, across: Math.max(...aside) - Math.min(...aside) };
};

/** In widths of the pen: two edges that are nearer than this run into each other, and a loop round them is a smear. */
const ONE_LINE = 2.5;

/**
 * What is seen along its plane, or nearly, is one line, and the pen draws that line once. Of a box the other faces are there
 * to draw the edge of such a face, so it has no line of its own.
 */
const withoutLoops = (lines: readonly PenLine[], width: number): PenLine[] => {
  const seen = lines.map((line) => ({ line, ...lengthwise(line.points) }));
  const isFlat = ({ line, across }: (typeof seen)[number]): boolean => line.closed && across < ONE_LINE * width;
  const [first] = seen;
  if (first !== undefined && seen.every(isFlat)) return [{ points: first.ends, closed: false }];
  return seen.filter((each) => !isFlat(each)).map(({ line }) => line);
};

/** A floor is level, so a hand draws it with care: it strays by less than the pen is wide, and a foot on it stays on it. */
const steady = ({ points, closed }: PenLine, ink: Ink): Ink =>
  closed || points.length > 2 ? ink : { ...ink, hand: Math.min(ink.hand, ink.width / strayOf(dist(points[0] as Vec2, points[1] as Vec2))) };

/** What is asked about a shape besides its kind: what covers it, and whether it is furniture of paper. */
interface Look {
  readonly type: Prop['type'];
  /** The parts of a filled body, if the whole figure is in front. */
  readonly over: readonly Outline[];
}

const drawShape = ({ type, over }: Look, { shape, lines }: SeenShape, ctx: RenderContext): SvgNode => {
  const { proj, style } = ctx;
  const ink: Ink = { hand: style.hand, width: style.props.strokeWidth * proj.s };
  return el('path', {
    'data-prop': type,
    d: lines.map((line) => drawnPolygon(line, steady(line, ink), over)).join(''),
    ...paint(ink, style.props.stroke, isFilled(shape) && over.length === 0 ? style.props.fill : 'none'),
  });
};

/**
 * A pen draws the edges of a block and nothing between them. A block is not made of wire, so its faces are paper that covers
 * what is behind it, like the paper inside the head.
 */
const inside = (lines: readonly PenLine[], fill: string): SvgNode =>
  el('path', { 'data-part': 'prop-inside', d: lines.map(({ points }) => polyline(points) + CLOSE).join(''), fill });

/** What lies under the lines of a shape: paper in a drawing by hand, and the colour of the style where the body interrupts a ruled one. */
const groundOf = (shape: Primitive, { over }: Look, { style }: RenderContext): string | null => {
  if (style.hand > 0) return shape.kind === 'box' || shape.kind === 'cylinder' ? style.background : null;
  return isFilled(shape) && over.length > 0 ? style.props.fill : null;
};

/** Of what the camera sees of a shape, the lines that are drawn. */
const drawnOf = (type: Prop['type'], views: readonly PenLine[], ctx: RenderContext): readonly PenLine[] => {
  const lines = withoutLoops(views, ctx.style.props.strokeWidth * ctx.skeleton.scale);
  return type === 'mat' ? lines.map((line) => (line.closed ? line : asFloor(line, ctx))) : lines;
};

const markOf = (type: Prop['type'], shape: Primitive, ctx: RenderContext, figure: SeenFigure): PropMark => {
  const project = viewProjector(ctx.skeleton.camera);
  const hides = hidingOf(shape, project);
  const views = projected(shape, project);
  const faces = views.map((line) => placed(line, ctx));
  const lines = drawnOf(type, views, ctx).map((line) => placed(line, ctx));
  // The line of a floor that is seen along its plane is under everybody, and nobody hides any of it.
  const isFloor = lines.every(({ closed }) => !closed) && shape.kind !== 'polyline';
  const look: Look = { type, over: isFloor || figure.marks.some((mark) => hides(mark.lines)) ? [] : figure.outlines() };
  const [drawn, ground] = [drawShape(look, { shape, lines }, ctx), groundOf(shape, look, ctx)];
  return { node: ground === null ? drawn : group({}, [inside(faces, ground), drawn]), lines: edgesOf(shape), hides, isBeside: besideOf(shape, project) };
};

/** What may be in front of the furniture: the marks of the figure, and of a filled one the bones of which something is drawn. */
export interface Figure {
  readonly marks: readonly Mark[];
  readonly bones: readonly BoneId[];
}

interface SeenFigure extends Figure {
  /** The shapes of a filled body. Between its parts there are gaps, and no edge of a mat is to be seen in them. */
  readonly outlines: () => readonly Outline[];
}

/** One mark for each shape of each prop, the floor and the walls first. */
export const propMarks = (ctx: RenderContext, props: readonly Prop[], figure: Figure): PropMark[] => {
  if (props.length === 0) return [];
  let known: readonly Outline[] | null = ctx.style.figure.body === 'solid' ? null : [];
  const seen: SeenFigure = { ...figure, outlines: () => (known ??= bodyOutlines(ctx, figure.bones)) };
  const shapes = props.flatMap((prop) => shapesOf(prop, ctx.skeleton).map((shape) => ({ type: prop.type, shape })));
  // A wall hides nothing, so its line goes down before the things that stand at it.
  const [walls, things] = [true, false].map((isWall) => shapes.filter(({ shape }) => (shape.kind === 'surface') === isWall)) as [typeof shapes, typeof shapes];
  return [...walls, ...things].map(({ type, shape }) => markOf(type, shape, ctx, seen));
};
