import { HEAD_RADII } from '../core/body.js';
import { DEFAULT_STYLE_ID, type StyleId } from '../format/vocabulary.js';
import { FONT } from './font.js';

/**
 * Style tokens. Everything the renderer draws reads its geometry and colour
 * from here, so a new look is a data change, never a code change. All sizes are
 * in stature units (1.0 = figure height) and scale with the canvas.
 */
export interface Style {
  readonly id: StyleId;
  readonly label: string;
  readonly background: string;
  readonly padding: number;
  /**
   * How much of a HAND is in the line. 0 is a ruler - a technical projection.
   * 1 is a pen held loosely. The 2D view is a drawing, not a screenshot of the
   * model, so the default is not 0.
   */
  readonly hand: number;
  readonly figure: {
    readonly stroke: string;
    /** Left-side bones take this stroke, so a profile tells left from right. */
    readonly strokeLeft: string;
    /** The width of a line: of a bone drawn as one, and of an outline. */
    readonly strokeWidth: number;
    /**
     * What the trunk, an arm and a leg are drawn as: lines, the outline of their shape on the colour of the
     * background, or their shape filled with a stroke colour. The trunk is in the middle and takes `stroke`.
     */
    readonly body: 'line' | 'outline' | 'solid';
    readonly lineCap: 'round' | 'butt' | 'square';
    readonly joints: 'none' | 'dots';
    readonly jointRadius: number;
    /**
     * The paper to be seen on either side of a part of the body that runs in front of another one. The part behind is
     * interrupted there. 0 is no gap. An `outline` body needs none, its lines part it already.
     */
    readonly occlusionGap: number;
  };
  readonly head: {
    readonly shape: 'ellipse' | 'circle' | 'none';
    readonly rx: number;
    readonly ry: number;
    readonly fill: string;
    readonly stroke: string;
    readonly strokeWidth: number;
    /** The back of the skull, greyed - which is what says where the figure is looking. */
    readonly shade: string;
    readonly shadeOpacity: number;
  };
  readonly muscles: {
    readonly show: boolean;
    readonly base: string;
    readonly opacity: number;
    readonly engaged: string;
    readonly stretched: string;
    readonly outline: string;
    readonly outlineWidth: number;
  };
  readonly props: {
    readonly stroke: string;
    readonly fill: string;
    readonly strokeWidth: number;
    /** The front edge of the mat, so a printout says which way the practice faces. */
    readonly accent: string;
  };
  readonly annotation: {
    readonly stroke: string;
    readonly strokeWidth: number;
    readonly accent: string;
    readonly color: string;
    readonly fontFamily: string;
    readonly fontSize: number;
    readonly dash: string;
  };
  readonly text: {
    readonly color: string;
    readonly muted: string;
    readonly fontFamily: string;
    readonly titleSize: number;
    readonly captionSize: number;
  };
}

export type StyleOverride = {
  readonly [K in keyof Style]?: Style[K] extends object ? Partial<Style[K]> : Style[K];
};

const stick: Style = {
  id: 'stick',
  label: 'Stick figure',
  background: '#ffffff',
  padding: 0.12,
  hand: 0.8,
  figure: {
    stroke: '#111111',
    strokeLeft: '#6b6b6b',
    strokeWidth: 0.022,
    body: 'line',
    lineCap: 'round',
    joints: 'none',
    jointRadius: 0.014,
    occlusionGap: 0.01,
  },
  head: {
    shape: 'ellipse',
    rx: HEAD_RADII.side,
    ry: HEAD_RADII.up,
    fill: '#ffffff',
    stroke: '#111111',
    strokeWidth: 0.02,
    shade: '#111111',
    shadeOpacity: 0.16,
  },
  muscles: {
    show: false,
    base: '#e6ded6',
    opacity: 1,
    engaged: '#d1495b',
    stretched: '#2a7fb8',
    outline: '#00000000',
    outlineWidth: 0,
  },
  props: { stroke: '#111111', fill: '#f0f0f0', strokeWidth: 0.008, accent: '#8a8a8a' },
  annotation: {
    stroke: '#c1121f',
    strokeWidth: 0.005,
    accent: '#c1121f',
    color: '#c1121f',
    fontFamily: FONT.cssFamily,
    fontSize: 0.045,
    dash: '0.03 0.02',
  },
  text: { color: '#111111', muted: '#666666', fontFamily: FONT.cssFamily, titleSize: 0.075, captionSize: 0.042 },
};

const anatomy: Style = {
  ...stick,
  id: 'anatomy',
  label: 'Anatomical infographic',
  // A medical plate is drawn, but it is drawn carefully.
  hand: 0.4,
  figure: { ...stick.figure, stroke: '#3d3d3d', strokeLeft: '#8f8f8f', strokeWidth: 0.012, joints: 'none', jointRadius: 0.009 },
  head: { ...stick.head, fill: '#f5efe8', stroke: '#3d3d3d', strokeWidth: 0.012 },
  muscles: {
    show: true,
    base: '#e0cfc2',
    opacity: 0.95,
    engaged: '#d1495b',
    stretched: '#3d7ea6',
    outline: '#9c8574',
    outlineWidth: 0.003,
  },
};

const silhouette: Style = {
  ...stick,
  id: 'silhouette',
  label: 'Filled silhouette',
  figure: {
    ...stick.figure,
    stroke: '#111111',
    strokeLeft: '#4d4d4d',
    strokeWidth: 0.062,
    body: 'solid',
    joints: 'none',
    jointRadius: 0,
  },
  // A black silhouette cannot grey its own skull, so the shade is struck in the
  // paper's own colour instead - the way a cut-paper figure would show it.
  head: {
    ...stick.head,
    rx: 0.05,
    ry: 0.066,
    fill: '#111111',
    stroke: '#111111',
    strokeWidth: 0.01,
    shade: '#ffffff',
    shadeOpacity: 0.22,
  },
};

const blueprint: Style = {
  ...stick,
  id: 'blueprint',
  label: 'Blueprint',
  // A blueprint is drawn with a ruler. That is the entire point of a blueprint.
  hand: 0,
  background: '#f3f7fb',
  figure: { ...stick.figure, stroke: '#1b3a5c', strokeLeft: '#7591b3', strokeWidth: 0.012, jointRadius: 0.01 },
  head: {
    ...stick.head,
    shape: 'circle',
    rx: 0.05,
    ry: 0.05,
    // The paper, so a line that runs behind the head is hidden by it.
    fill: '#f3f7fb',
    stroke: '#1b3a5c',
    strokeWidth: 0.012,
    shade: '#1b3a5c',
    shadeOpacity: 0.12,
  },
  props: { stroke: '#1b3a5c', fill: '#e2ecf5', strokeWidth: 0.006, accent: '#7591b3' },
  annotation: { ...stick.annotation, stroke: '#c1121f', accent: '#c1121f', color: '#1b3a5c', strokeWidth: 0.004 },
  text: { ...stick.text, color: '#1b3a5c', muted: '#5c7998' },
};

const ink: Style = {
  ...stick,
  id: 'ink',
  label: 'Brush ink',
  hand: 1,
  figure: { ...stick.figure, strokeLeft: '#5d5d5d', strokeWidth: 0.038, joints: 'none', jointRadius: 0 },
  head: { ...stick.head, rx: 0.05, ry: 0.064, strokeWidth: 0.032 },
};

const poster: Style = {
  ...stick,
  id: 'poster',
  label: 'Poster',
  background: '#fdf6ec',
  figure: { ...stick.figure, stroke: '#1d1d1b', strokeLeft: '#6e6e6a', strokeWidth: 0.03, jointRadius: 0.016 },
  head: { ...stick.head, fill: '#f4a259', stroke: '#1d1d1b', strokeWidth: 0.026, rx: 0.05, ry: 0.066, shadeOpacity: 0.22 },
  props: { stroke: '#1d1d1b', fill: '#8cb369', strokeWidth: 0.012, accent: '#4f6b3f' },
  annotation: { ...stick.annotation, stroke: '#bc4b51', accent: '#bc4b51', color: '#1d1d1b' },
};

const minimal: Style = {
  ...stick,
  id: 'minimal',
  label: 'Minimal',
  hand: 0.45,
  figure: { ...stick.figure, stroke: '#54595e', strokeLeft: '#8a9096', strokeWidth: 0.01, joints: 'none', jointRadius: 0 },
  head: { ...stick.head, stroke: '#54595e', strokeWidth: 0.01, shade: '#9aa0a6', shadeOpacity: 0.18 },
  props: { ...stick.props, stroke: '#9aa0a6', accent: '#9aa0a6' },
  annotation: { ...stick.annotation, stroke: '#9aa0a6', color: '#9aa0a6', accent: '#9aa0a6' },
};

export const STYLES: Record<StyleId, Style> = { stick, anatomy, silhouette, blueprint, ink, poster, minimal };

export const isStyleId = (value: string): value is StyleId => Object.hasOwn(STYLES, value);

/** Merge a partial override one level deep - deep enough for the token tree, shallow enough to stay predictable. */
export const resolveStyle = (id: StyleId = DEFAULT_STYLE_ID, override: StyleOverride = {}): Style => {
  const base = STYLES[id];
  const merged: Record<string, unknown> = { ...base };
  for (const [key, value] of Object.entries(override)) {
    const current = merged[key];
    merged[key] =
      typeof value === 'object' && value !== null && typeof current === 'object' && current !== null
        ? { ...current, ...value }
        : value;
  }
  return merged as unknown as Style;
};
