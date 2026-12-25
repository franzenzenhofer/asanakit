import { resolveCamera, type CameraInput } from '../core/camera.js';
import type { Bounds, Rig, Skeleton } from '../core/types.js';
import type { PoseSpec, StyleId } from '../format/index.js';
import { solvePose } from '../solve.js';
import { renderMuscles } from './anatomy.js';
import { annotationsBounds, arrowMarker, renderAnnotations } from './annotations.js';
import { viewSkeleton, type ViewSkeleton } from './camera.js';
import type { RenderContext } from './context.js';
import { renderFigure } from './figure.js';
import { fitProjection, padBounds, shiftProjection, unionBounds } from './project.js';
import { propsBounds, renderProps } from './props.js';
import { resolveStyle, type Style, type StyleOverride } from './styles.js';
import { el, serialize, type SvgNode } from './svg.js';
import { captionLayer, layoutWords, titleLayer, type Words } from './words.js';

export interface RenderOptions {
  readonly width?: number;
  readonly height?: number;
  readonly style?: StyleId;
  readonly styleOverride?: StyleOverride;
  readonly rig?: Rig;
  /** Viewpoint: a preset name or orbit angles. Overrides the pose's own `camera`. */
  readonly camera?: CameraInput;
  /** A solved skeleton to draw instead of solving the figure, e.g. one settled on the floor. */
  readonly skeleton?: Skeleton;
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

/** Everything that must be visible: the figure, its props and its annotations. */
export const contentBounds = (pose: PoseSpec, skeleton: ViewSkeleton, style: Style): Bounds => {
  const headPad = Math.max(style.head.rx, style.head.ry) * skeleton.scale;
  let bounds = padBounds(skeleton.bounds, headPad);

  const props = propsBounds(pose.props, skeleton);
  if (props !== null) bounds = unionBounds(bounds, props);

  const annotations = annotationsBounds(pose.annotations, skeleton);
  if (annotations !== null) bounds = unionBounds(bounds, annotations);

  return padBounds(bounds, style.padding);
};

const styleFor = (options: RenderOptions): Style => {
  const base = resolveStyle(options.style, options.styleOverride);
  if (options.muscles === undefined) return base;
  return { ...base, muscles: { ...base.muscles, show: options.muscles } };
};

interface Layout {
  readonly width: number;
  readonly height: number;
  readonly words: Words;
}

const layoutFor = (pose: PoseSpec, options: RenderOptions, style: Style): Layout => {
  const width = options.width ?? DEFAULT_WIDTH;
  const height = options.height ?? DEFAULT_HEIGHT;
  const written = {
    ...(options.title === true ? { title: pose.name, sanskrit: pose.sanskrit } : {}),
    cues: options.caption === true ? pose.cues : [],
  };
  return { width, height, words: layoutWords(written, { width, height }, style) };
};

const compact = (nodes: readonly (SvgNode | null)[]): SvgNode[] => nodes.filter((n): n is SvgNode => n !== null);

const layers = (pose: PoseSpec, ctx: RenderContext): SvgNode[] =>
  compact([
    renderProps(ctx, pose.props),
    renderMuscles(ctx, pose.muscles.engaged, pose.muscles.stretched),
    renderFigure(ctx),
    renderAnnotations(ctx, pose.annotations),
  ]);

/** Where everything stands in a picture, before anything is drawn. */
interface Scene {
  readonly layout: Layout;
  readonly ctx: RenderContext;
}

/** The one place that decides position and size of a figure in its picture, for drawing it and for reading it. */
export const sceneOf = (pose: PoseSpec, options: RenderOptions): Scene => {
  const style = styleFor(options);
  const layout = layoutFor(pose, options, style);

  const solved = options.skeleton ?? solvePose(pose, options.rig);
  const camera = resolveCamera(options.camera ?? pose.camera);
  const skeleton = viewSkeleton(solved, camera);
  const content = contentBounds(pose, skeleton, style);
  const { titleBand, captionBand } = layout.words;
  const stage = Math.max(layout.height - titleBand - captionBand, 1);
  const proj = shiftProjection(fitProjection(content, layout.width, stage), titleBand);

  return { layout, ctx: { skeleton, content, style, proj } };
};

export const renderSvgNode = (pose: PoseSpec, options: RenderOptions = {}): SvgNode => {
  const { layout, ctx } = sceneOf(pose, options);
  const { style } = ctx;
  const { width, height, words } = layout;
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
      arrowMarker(style.annotation.accent),
      ...(background === 'none'
        ? []
        : [el('rect', { 'data-layer': 'background', x: 0, y: 0, width, height, fill: background })]),
      ...titleLayer(words, style),
      ...layers(pose, ctx),
      ...captionLayer(words, style),
    ],
  );
};

/** Render a pose to a standalone, deterministic SVG document. */
export const renderSvg = (pose: PoseSpec, options: RenderOptions = {}): string =>
  serialize(renderSvgNode(pose, options));
