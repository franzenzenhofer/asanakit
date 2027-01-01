import { HEAD_RADII } from '../core/body.js';
import { DEFAULT_STYLE_ID, STYLE_IDS, type StyleId } from '../format/vocabulary.js';
import { FONT } from './font.js';

/**
 * Style tokens. Everything the renderer draws reads its geometry and colour
 * from here, so a new look is a data change, never a code change. All sizes are
 * in stature units (1.0 = figure height) and scale with the canvas.
 */
export interface Style {
  readonly id: StyleId;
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
    /** Red for a working muscle, a full patch, and blue for a stretched one, which is striped: so a black and white print tells them apart too. */
    readonly engaged: string;
    readonly stretched: string;
    /** The width of a stripe, and of the ground between two of them. */
    readonly stripe: number;
    /** The ground to be seen round every patch, between it and the outline of the body or the next muscle. */
    readonly gap: number;
  };
  readonly props: {
    readonly stroke: string;
    readonly fill: string;
    readonly strokeWidth: number;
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
    occlusionGap: 0.006,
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
  muscles: { show: false, engaged: '#d1495b', stretched: '#3d7ea6', gap: 0.005, stripe: 0.011 },
  props: { stroke: '#111111', fill: '#f0f0f0', strokeWidth: 0.008 },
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

/** Exact straight lines in blue: a technical drawing. */
const blueprint: Style = {
  ...stick,
  id: 'blueprint',
  hand: 0,
  figure: { ...stick.figure, stroke: '#1b3a5c', strokeLeft: '#5f7ea3', strokeWidth: 0.012, jointRadius: 0.01 },
  head: { ...stick.head, shape: 'circle', rx: 0.05, ry: 0.05, stroke: '#1b3a5c', strokeWidth: 0.012, shade: '#1b3a5c', shadeOpacity: 0.12 },
  props: { stroke: '#1b3a5c', fill: '#e2ecf5', strokeWidth: 0.006 },
  annotation: { ...stick.annotation, color: '#1b3a5c', strokeWidth: 0.004 },
  text: { ...stick.text, color: '#1b3a5c', muted: '#5c7998' },
};

/** A body as one fine line round it. */
const outline: Style = {
  ...stick,
  id: 'outline',
  figure: { ...stick.figure, strokeWidth: 0.012, body: 'outline' },
  // The line of the body is ruled, and the head is drawn with a pen, which leaves three quarters of its width: on paper the two are equally wide.
  head: { ...stick.head, strokeWidth: 0.016 },
};

/** A body as one dark shape. Where an arm lies before the trunk, a gap shows it. */
const solid: Style = {
  ...stick,
  id: 'solid',
  // Narrower than between two lines, or a leg that looks out beside an arm of its own tone would be all gap.
  figure: { ...stick.figure, body: 'solid', occlusionGap: 0.0042 },
  // A dark head cannot be greyed, so its back is lightened instead, the way a cut-paper figure would show it.
  head: { ...stick.head, fill: '#111111', strokeWidth: 0.01, shade: '#ffffff', shadeOpacity: 0.22 },
  // On the dark body a light tone shows.
  muscles: { ...stick.muscles, engaged: '#d9d9d9', stretched: '#d9d9d9' },
};

/** The outlined body with the muscles of the pose on it. */
const anatomy: Style = { ...outline, id: 'anatomy', muscles: { ...outline.muscles, show: true } };

export const STYLES: Readonly<Record<StyleId, Style>> = { stick, blueprint, outline, solid, anatomy };

export const isStyleId = (value: string): value is StyleId => Object.hasOwn(STYLES, value);

/** The style with this id, or an error. Merge a partial override one level deep - deep enough for the token tree, shallow enough to stay predictable. */
export const resolveStyle = (id: StyleId = DEFAULT_STYLE_ID, override: StyleOverride = {}): Style => {
  if (!isStyleId(id)) throw new Error(`Unknown style "${String(id)}". Available: ${STYLE_IDS.join(', ')}`);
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
