/**
 * Contact sheets for the eye: a grid of blocks, one block per pose (or per style),
 * each block a heading over a row of captioned figures.
 *
 * Pure: poses in, SVG text out. `look.ts` decides what goes on which sheet and
 * writes the files.
 */
import {
  type CameraInput,
  FONT,
  type PoseSpec,
  type RenderOptions,
  renderSvg,
  STYLE_NAMES,
  type StyleId,
  type StyleOverride,
} from '@franzenzenhofer/asanakit-engine';
import { documentOf, placedAt, type Size, type Svg } from './nested-svg.js';

/** Strong enough to tell apart in a thin line, and not used by any figure style. */
export const SIDE_COLOURS = { left: '#0057d9', right: '#d90429' } as const;

interface Cell {
  readonly caption: string;
  readonly figure: Svg;
}

export interface Block {
  readonly heading: string;
  readonly cells: readonly Cell[];
}

export interface ContactSheet {
  readonly title: string;
  /** Blocks per row. */
  readonly columns: number;
  /** The size of one figure. */
  readonly cell: Size;
  /** Every block of a sheet has the same number of cells. */
  readonly blocks: readonly Block[];
}

/** One way of looking at a pose. */
export interface View {
  readonly caption: (pose: PoseSpec) => string;
  readonly draw: (pose: PoseSpec, size: Size) => Svg;
}

/**
 * Paint the left bones blue and the right bones red. The style tokens cannot do
 * this: they give the spine the colour of the right side, and here it must stay
 * neutral.
 */
const paintSides = (figure: Svg): Svg =>
  figure.replace(/<[^>]* data-side="(left|right)"[^>]*>/g, (tag, side: 'left' | 'right') =>
    tag.replace(/ fill="[^"]*"/, ` fill="${SIDE_COLOURS[side]}"`),
  );

/** The narrow padding gives the small cells a larger figure. */
const SIDES_STYLE: StyleOverride = { padding: 0.03 };

const drawSides = (pose: PoseSpec, options: RenderOptions): Svg =>
  paintSides(renderSvg(pose, { ...options, styleOverride: SIDES_STYLE }));

const describeCamera = (camera: CameraInput): string =>
  typeof camera === 'string'
    ? camera
    : `azimuth ${camera.azimuth ?? 0}, elevation ${camera.elevation ?? 0}, roll ${camera.roll ?? 0}`;

const presetView = (camera: 'front' | 'side' | 'three-quarter'): View => ({
  caption: () => camera,
  draw: (pose, size) => drawSides(pose, { ...size, camera }),
});

export const FRONT_VIEW = presetView('front');
export const SIDE_VIEW = presetView('side');
export const THREE_QUARTER_VIEW = presetView('three-quarter');

export const OWN_VIEW: View = {
  caption: (pose) => `own camera: ${describeCamera(pose.camera)}`,
  draw: (pose, size) => drawSides(pose, size),
};

/** The default figure exactly as a teacher gets it. */
export const REAL_VIEW: View = {
  caption: (pose) => `default figure: ${describeCamera(pose.camera)}`,
  draw: (pose, size) => renderSvg(pose, size),
};

export const poseBlock = (pose: PoseSpec, views: readonly View[], size: Size): Block => ({
  heading: pose.id,
  cells: views.map((view) => ({ caption: view.caption(pose), figure: view.draw(pose, size) })),
});

export const styleBlock = (pose: PoseSpec, style: StyleId, size: Size): Block => ({
  heading: style,
  cells: [{ caption: STYLE_NAMES[style], figure: renderSvg(pose, { ...size, style }) }],
});

const AROUND = ['front', 'side', 'three-quarter', 'back'] as const;

/** One pose in one style from all around. */
export const aroundBlock = (pose: PoseSpec, style: StyleId, size: Size): Block => ({
  heading: `${pose.id}, ${STYLE_NAMES[style]}`,
  cells: AROUND.map((camera) => ({ caption: camera, figure: renderSvg(pose, { ...size, style, camera }) })),
});

const MARGIN = 24;
const TITLE_BAND = 52;
const HEADING_BAND = 38;
const CAPTION_BAND = 32;
const FONT_SIZE = { title: 28, heading: 22, caption: 20 } as const;

interface Label {
  readonly x: number;
  readonly y: number;
  readonly size: number;
}

const escaped = (text: string): string =>
  text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');

const label = ({ x, y, size }: Label, text: string): Svg =>
  `<text x="${x}" y="${y}" fill="#111111" font-family="${FONT.cssFamily}"` +
  ` font-size="${size}" font-weight="${size === FONT_SIZE.caption ? 400 : 700}">${escaped(text)}</text>`;

const drawCell = (cell: Cell, x: number, height: number): Svg =>
  placedAt(x, HEADING_BAND, [cell.figure, label({ x: 10, y: height + 20, size: FONT_SIZE.caption }, cell.caption)]);

const drawBlock = (block: Block, cell: Size, frame: Size): Svg[] => [
  ...block.cells.map((c, i) => drawCell(c, i * cell.width, cell.height)),
  label({ x: 10, y: 26, size: FONT_SIZE.heading }, block.heading),
  `<rect x="0" y="0" width="${frame.width}" height="${frame.height}" fill="none" stroke="#b8b8b8" stroke-width="1"/>`,
];

export const contactSheet = ({ title, columns, cell, blocks }: ContactSheet): string => {
  const cellsPerBlock = Math.max(...blocks.map((block) => block.cells.length));
  const frame = { width: cellsPerBlock * cell.width, height: HEADING_BAND + cell.height + CAPTION_BAND };
  const width = 2 * MARGIN + Math.min(columns, blocks.length) * frame.width;
  const height = 2 * MARGIN + TITLE_BAND + Math.ceil(blocks.length / columns) * frame.height;

  const placed = blocks.map((block, i) => {
    const x = MARGIN + (i % columns) * frame.width;
    const y = MARGIN + TITLE_BAND + Math.floor(i / columns) * frame.height;
    return placedAt(x, y, drawBlock(block, cell, frame));
  });

  return documentOf({ width, height }, [
    `<rect x="0" y="0" width="${width}" height="${height}" fill="#ffffff"/>`,
    label({ x: MARGIN, y: MARGIN + 28, size: FONT_SIZE.title }, title),
    ...placed,
  ]);
};
