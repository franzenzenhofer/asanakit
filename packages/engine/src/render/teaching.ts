/**
 * Two marks for teaching, drawn only when somebody asks: where the eyes look, and what the breath does.
 *
 * Both come from the data of the pose. A pose that does not name a gaze or a breath gets no mark for it.
 */
import type { Bounds } from '../core/types.js';
import type { Vec2 } from '../core/vec2.js';
import { add3, scale3, type Vec3 } from '../core/vec3.js';
import type { PoseSpec } from '../format/index.js';
import type { Breath } from '../format/vocabulary.js';
import { viewProjector, type ViewSkeleton } from './camera.js';
import type { RenderContext } from './context.js';
import { gazeOf } from './gaze.js';
import { drawnLine, drawnPolygon } from './hand.js';
import { boundsOfPoints } from './project.js';
import { el, group, type SvgNode } from './svg.js';

/** The marks a picture is asked for. */
export interface TeachingMarks {
  /** Draw where the eyes look, as a short dashed line from the head. Needs the pose's `drishti`. */
  readonly gaze?: boolean;
  /** Draw what the breath does, as a small sign in the top right corner. Needs the pose's `breath`. */
  readonly breath?: boolean;
}

/**
 * The strokes of a gaze line, from the eyes on, in statures. Dashes are how a line of sight is told from a limb. The
 * first one begins where the outline of the head is behind it.
 */
const DASHES: readonly Vec2[] = [[0.035, 0.07], [0.09, 0.125], [0.145, 0.18]];
const GAZE_END = 0.18;

/** Seen shorter than this, in statures, the line points at the camera or away from it, and is a dot. */
const DOT_BELOW = 0.02;
const DOT_RADIUS = 0.008;

/** The edge of paper around a gaze line that runs over the figure, in statures: black on a black neck it would be lost. */
const PAPER_EDGE = 0.0025;

/** The free square in the corner that holds the sign of the breath, and half the size of the sign, in statures. */
export const BREATH_ROOM = 0.12;
const BREATH_HALF = 0.032;

/** The strokes in space, as pairs of start and end. A target nearer than the end of the line draws all of it in. */
const strokesOf = ({ drishti }: PoseSpec, { source, scale }: ViewSkeleton): (readonly [Vec3, Vec3])[] => {
  const gaze = drishti === undefined ? null : gazeOf(drishti, source);
  if (gaze === null) return [];
  const drawnIn = Math.min(1, gaze.distance / (GAZE_END * scale));
  const at = (along: number): Vec3 => add3(gaze.eyes, scale3(gaze.direction, along * scale * drawnIn));
  return DASHES.map(([from, to]) => [at(from), at(to)]);
};

/** What the gaze line needs of the picture. The sign of the breath has its own room, see `BREATH_ROOM`. */
export const gazeBounds = (pose: PoseSpec, skeleton: ViewSkeleton): Bounds | null => {
  const toView = viewProjector(skeleton.camera);
  const points = strokesOf(pose, skeleton).flat().map((point): Vec2 => {
    const [x, y] = toView(point);
    return [x, y];
  });
  return points.length === 0 ? null : boundsOfPoints(points);
};

/** The thin pen of a style, which also draws its ground line. */
const thinPen = ({ style, proj }: RenderContext): { hand: number; width: number } => ({
  hand: style.hand,
  width: style.props.strokeWidth * proj.s,
});

/** A pen mark is a shape and is filled; under a ruler it is bare geometry and is stroked. */
const penMark = (d: string, ctx: RenderContext): SvgNode => {
  const { hand, width } = thinPen(ctx);
  const colour = ctx.style.props.stroke;
  return el('path', {
    'data-part': 'stroke',
    d,
    ...(hand > 0
      ? { fill: colour }
      : { fill: 'none', stroke: colour, 'stroke-width': width, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }),
  });
};

const paperUnder = (d: string, ctx: RenderContext): SvgNode => {
  const { hand, width } = thinPen(ctx);
  const paper = ctx.style.background;
  const edges = 2 * PAPER_EDGE * ctx.proj.s;
  return el('path', {
    'data-part': 'edge',
    d,
    fill: hand > 0 ? paper : 'none',
    stroke: paper,
    'stroke-width': hand > 0 ? edges : width + edges,
    'stroke-linecap': 'round',
    'stroke-linejoin': 'round',
  });
};

const dashes = (lines: readonly (readonly [Vec2, Vec2])[], ctx: RenderContext): SvgNode[] => {
  const marks = lines.map(([from, to]) => drawnLine(from, to, thinPen(ctx)));
  return [paperUnder(marks.join(''), ctx), ...marks.map((d) => penMark(d, ctx))];
};

const dot = ([cx, cy]: Vec2, { proj, style }: RenderContext): SvgNode[] => [
  el('circle', { 'data-part': 'edge', cx, cy, r: (DOT_RADIUS + PAPER_EDGE) * proj.s, fill: style.background }),
  el('circle', { 'data-part': 'stroke', cx, cy, r: DOT_RADIUS * proj.s, fill: style.props.stroke }),
];

interface GazeMark {
  readonly node: SvgNode;
  /** Whether the line runs toward the camera from the middle of the head, or away behind it. */
  readonly place: 'over' | 'under';
}

/** The gaze as the camera sees it, and whether it is painted before the figure or after it. */
export const gazeMark = (pose: PoseSpec, ctx: RenderContext): GazeMark | null => {
  const { skeleton, proj } = ctx;
  const strokes = strokesOf(pose, skeleton);
  const [first, last] = [strokes[0]?.[0], strokes.at(-1)?.[1]];
  if (first === undefined || last === undefined) return null;

  const toView = viewProjector(skeleton.camera);
  const inPicture = (point: Vec3): Vec2 => {
    const [x, y] = toView(point);
    return proj.p([x, y]);
  };
  const [start, end] = [inPicture(first), inPicture(last)];
  const isDot = Math.hypot(end[0] - start[0], end[1] - start[1]) < DOT_BELOW * proj.s * skeleton.scale;
  const nodes = isDot ? dot(start, ctx) : dashes(strokes.map(([from, to]) => [inPicture(from), inPicture(to)] as const), ctx);

  const middle = (toView(first)[2] + toView(last)[2]) / 2;
  const head = toView(skeleton.source.landmarks.headCenter)[2];
  return {
    node: group({ 'data-layer': 'gaze', 'data-drishti': pose.drishti }, nodes),
    place: middle < head ? 'under' : 'over',
  };
};

interface Sign {
  readonly points: readonly Vec2[];
  readonly closed: boolean;
}

/** One wave and a half, from edge to edge. */
const WAVE: readonly Vec2[] = Array.from({ length: 13 }, (_, i): Vec2 => [i / 6 - 1, 0.4 * Math.sin((i / 12) * 3 * Math.PI)]);

/**
 * The signs a practice sheet prints beside its steps, drawn with the pen: up, down, a block that stays, a wave that
 * comes and goes. `free` has one because it is an instruction too: breathe as you like. From -1 to 1, y up.
 */
const SIGNS: Readonly<Record<Breath, Sign>> = {
  inhale: { points: [[-1, -0.85], [0, 0.85], [1, -0.85]], closed: true },
  exhale: { points: [[-1, 0.85], [0, -0.85], [1, 0.85]], closed: true },
  hold: { points: [[-0.85, -0.85], [-0.85, 0.85], [0.85, 0.85], [0.85, -0.85]], closed: true },
  free: { points: WAVE, closed: false },
};

/**
 * The sign of the breath, in the top right corner of the content. Nothing else can be there: the content is the
 * figure, its props and its gaze with a margin around them that is at least `BREATH_ROOM` wide.
 */
export const breathMark = ({ breath }: PoseSpec, ctx: RenderContext): SvgNode | null => {
  if (breath === undefined) return null;
  const { content, proj } = ctx;
  const { points, closed } = SIGNS[breath];
  const [x, y] = [content.maxX - BREATH_ROOM / 2, content.maxY - BREATH_ROOM / 2];
  const placed = points.map(([across, up]) => proj.p([x + across * BREATH_HALF, y + up * BREATH_HALF]));
  return group({ 'data-layer': 'breath', 'data-breath': breath }, [penMark(drawnPolygon(placed, thinPen(ctx), closed), ctx)]);
};
