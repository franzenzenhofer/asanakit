import { resolveCamera, type CameraInput } from '../core/camera.js';
import type { Bounds, Rig, Skeleton } from '../core/types.js';
import type { PoseSpec, StyleId } from '../format/index.js';
import { solvePose } from '../solve.js';
import type { Upright } from './annotation-marks.js';
import { annotationsBounds, renderAnnotations } from './annotations.js';
import { viewSkeleton, type ViewSkeleton } from './camera.js';
import type { RenderContext } from './context.js';
import { renderFigure } from './figure.js';
import { setOnFloor } from './figure-solids.js';
import {
  fitProjection, padBounds, type Projection, shiftProjection, type Stand, standProjection, unionBounds,
} from './project.js';
import { propsBounds } from './props.js';
import { resolveStyle, type Style, STYLES, type StyleOverride } from './styles.js';
import { el, serialize, type SvgNode } from './svg.js';
import { BREATH_ROOM, breathMark, gazeBounds, gazeMark, type TeachingMarks } from './teaching.js';
import { captionLayer, layoutWords, titleLayer, type Words } from './words.js';

export interface RenderOptions extends TeachingMarks {
  readonly width?: number;
  readonly height?: number;
  readonly style?: StyleId;
  readonly styleOverride?: StyleOverride;
  readonly rig?: Rig;
  /** Viewpoint: a preset name or orbit angles. Overrides the pose's own `camera`. */
  readonly camera?: CameraInput;
  /** A solved skeleton to draw instead of solving the figure, e.g. one settled on the floor. */
  readonly skeleton?: Skeleton;
  /** Size and place of the figure, for pictures that belong together. Without it the figure fills its picture. */
  readonly stand?: Stand;
  /** Draw the pose name (and Sanskrit name) above the figure. */
  readonly title?: boolean;
  /** Draw the teaching cues below the figure. */
  readonly caption?: boolean;
  readonly background?: string;
  /** Force the muscle layer on or off, overriding the style. */
  readonly muscles?: boolean;
}

export const DEFAULT_WIDTH = 600;
export const DEFAULT_HEIGHT = 800;

/** Everything that must be visible: the figure, its props, its annotations and the marks that are asked for. */
export const contentBounds = (pose: PoseSpec, skeleton: ViewSkeleton, style: Style, marks: TeachingMarks = {}): Bounds => {
  const headPad = Math.max(style.head.rx, style.head.ry) * skeleton.scale;
  let bounds = padBounds(skeleton.bounds, headPad);

  const props = propsBounds(pose.props, skeleton);
  if (props !== null) bounds = unionBounds(bounds, props);

  const annotations = annotationsBounds(pose.annotations, skeleton, style);
  if (annotations !== null) bounds = unionBounds(bounds, annotations);

  const gaze = marks.gaze === true ? gazeBounds(pose, skeleton) : null;
  if (gaze !== null) bounds = unionBounds(bounds, gaze);

  const hasBreath = marks.breath === true && pose.breath !== undefined;
  return padBounds(bounds, hasBreath ? Math.max(style.padding, BREATH_ROOM) : style.padding);
};

/**
 * What is laid down as paper, inside a head and an outlined body and round a gaze line, has the colour of the picture behind it. In a
 * picture without a background it keeps the colour of the style: an outlined body still hides what is behind it.
 */
const paperOf = ({ background }: RenderOptions, style: Style): string =>
  background === undefined || background === 'none' ? style.background : background;

/** An open head is filled with the paper of its style, so on another paper it has that one. A colour given for the head stays. */
const headFill = ({ styleOverride }: RenderOptions, { id, head }: Style, paper: string): string => {
  const isOpen = styleOverride?.head?.fill === undefined && head.fill === STYLES[id].background;
  return isOpen ? paper : head.fill;
};

const styleFor = (options: RenderOptions): Style => {
  const base = resolveStyle(options.style, options.styleOverride);
  const { muscles, head } = base;
  const background = paperOf(options, base);
  return {
    ...base,
    background,
    head: { ...head, fill: headFill(options, base, background) },
    muscles: { ...muscles, show: options.muscles ?? muscles.show },
  };
};

/** What a picture has to hold: known before anybody decides how large the figure is drawn. */
interface MeasuredPicture {
  readonly width: number;
  readonly height: number;
  readonly words: Words;
  readonly style: Style;
  /** As the solver gave it. */
  readonly solved: Skeleton;
  /** As it is drawn: a body is raised until it lies on the floor. */
  readonly skeleton: ViewSkeleton;
  readonly content: Bounds;
}

/**
 * A body lies on the floor with its surface. The lines of a line figure have no body: a teacher draws the leg that lies on
 * the floor on the line of the floor, and a head beside it crosses that line. Raised by half a head, a figure in savasana
 * would hover over its mat.
 */
const standing = (solved: Skeleton, style: Style): Skeleton =>
  style.figure.body === 'line' ? solved : setOnFloor(solved, style);

export const measurePicture = (pose: PoseSpec, options: RenderOptions): MeasuredPicture => {
  const style = styleFor(options);
  const width = options.width ?? DEFAULT_WIDTH;
  const height = options.height ?? DEFAULT_HEIGHT;
  const written = {
    ...(options.title === true ? { title: pose.name, sanskrit: pose.sanskrit } : {}),
    cues: options.caption === true ? pose.cues : [],
  };
  const solved = options.skeleton ?? solvePose(pose, options.rig);
  const skeleton = viewSkeleton(standing(solved, style), resolveCamera(options.camera ?? pose.camera));
  return {
    width,
    height,
    words: layoutWords(written, { width, height }, style),
    style,
    solved,
    skeleton,
    content: contentBounds(pose, skeleton, style, options),
  };
};

/** The figure as large as the room between its names and its cues allows, in the middle of it. */
const fittedProjection = ({ content, width, height, words }: MeasuredPicture): Projection => {
  const stage = Math.max(height - words.titleBand - words.captionBand, 1);
  return shiftProjection(fitProjection(content, width, stage), words.titleBand);
};

const compact = (nodes: readonly (SvgNode | null)[]): SvgNode[] => nodes.filter((n): n is SvgNode => n !== null);

const layers = (pose: PoseSpec, ctx: RenderContext, marks: TeachingMarks): SvgNode[] => {
  const gaze = marks.gaze === true ? gazeMark(pose, ctx) : null;
  const { behind, figure } = renderFigure(ctx, pose.props);
  return compact([
    behind,
    gaze?.place === 'under' ? gaze.node : null,
    figure,
    gaze?.place === 'over' ? gaze.node : null,
    renderAnnotations(ctx, pose.annotations),
    marks.breath === true ? breathMark(pose, ctx) : null,
  ]);
};

/** From the lowest to the highest point of the picture that belongs to the figure, as the camera sees it. */
const uprightOf = ({ height, words }: MeasuredPicture, proj: Projection, room?: Stand['room']): Upright => {
  const { top, bottom } = room ?? { top: words.titleBand, bottom: height - words.captionBand };
  return { minY: proj.back([0, bottom])[1], maxY: proj.back([0, top])[1] };
};

/** Where everything stands in a picture, before anything is drawn. */
interface Scene {
  readonly picture: MeasuredPicture;
  readonly ctx: RenderContext;
}

/** The one place that decides position and size of a figure in its picture, for drawing it and for reading it. */
export const sceneOf = (pose: PoseSpec, options: RenderOptions): Scene => {
  const picture = measurePicture(pose, options);
  const { skeleton, content, style, width } = picture;
  const proj =
    options.stand === undefined ? fittedProjection(picture) : standProjection(content, width, options.stand);
  const upright = uprightOf(picture, proj, options.stand?.room);
  return { picture, ctx: { skeleton, content, upright, style, proj, work: pose.muscles } };
};

export const renderSvgNode = (pose: PoseSpec, options: RenderOptions = {}): SvgNode => {
  const { picture, ctx } = sceneOf(pose, options);
  const { style, width, height, words } = picture;
  const background = options.background ?? style.background;

  return el(
    'svg',
    {
      xmlns: 'http://www.w3.org/2000/svg',
      viewBox: `0 0 ${width} ${height}`,
      width,
      height,
      'data-pose': pose.id,
      'data-style': style.id,
      role: 'img',
      'aria-label': `${pose.name}${pose.sanskrit === undefined ? '' : ` (${pose.sanskrit})`}`,
    },
    [
      ...(background === 'none'
        ? []
        : [el('rect', { 'data-layer': 'background', x: 0, y: 0, width, height, fill: background })]),
      ...titleLayer(words, style),
      ...layers(pose, ctx, options),
      ...captionLayer(words, style),
    ],
  );
};

/** Render a pose to a standalone, deterministic SVG document. */
export const renderSvg = (pose: PoseSpec, options: RenderOptions = {}): string =>
  serialize(renderSvgNode(pose, options));
