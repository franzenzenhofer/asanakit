/**
 * Contact sheets for the eye: a grid of blocks, one block per pose (or per style),
 * each block a heading over a row of captioned figures.
 *
 * Pure: poses in, SVG text out. `look.ts` decides what goes on which sheet and
 * writes the files.
 */
import type { CameraInput } from '../src/core/camera.js';
import type { PoseSpec } from '../src/model/index.js';
import {
  el,
  group,
  renderSvgNode,
  serialize,
  STYLES,
  textEl,
  type RenderOptions,
  type StyleId,
  type StyleOverride,
  type SvgNode,
} from '../src/render/index.js';

/** Strong enough to tell apart in a thin line, and not used by any figure style. */
export const SIDE_COLOURS = { left: '#0057d9', right: '#d90429' } as const;

export interface Size {
  readonly width: number;
  readonly height: number;
}

interface Cell {
  readonly caption: string;
  readonly figure: SvgNode;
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
  readonly draw: (pose: PoseSpec, size: Size) => SvgNode;
}

/**
 * Paint the left bones blue and the right bones red. The style tokens cannot do
 * this: they give the spine the colour of the right side, and here it must stay
 * neutral.
 */
const paintSides = (node: SvgNode): SvgNode => {
  const side = node.attrs['data-side'];
  const attrs = side === 'left' || side === 'right' ? { ...node.attrs, fill: SIDE_COLOURS[side] } : node.attrs;
  return { ...node, attrs, children: node.children.map(paintSides) };
};

/**
 * Limbs behind the trunk are not faded here: a pale blue is hard to tell from a
 * pale red. The narrow padding gives the small cells a larger figure.
 */
const SIDES_STYLE: StyleOverride = { padding: 0.03, figure: { farOpacity: 1 } };

const drawSides = (pose: PoseSpec, options: RenderOptions): SvgNode =>
  paintSides(renderSvgNode(pose, { ...options, styleOverride: SIDES_STYLE }));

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
  draw: (pose, size) => renderSvgNode(pose, size),
};

export const poseBlock = (pose: PoseSpec, views: readonly View[], size: Size): Block => ({
  heading: pose.id,
  cells: views.map((view) => ({ caption: view.caption(pose), figure: view.draw(pose, size) })),
});

export const styleBlock = (pose: PoseSpec, style: StyleId, size: Size): Block => ({
  heading: style,
  cells: [{ caption: STYLES[style].label, figure: renderSvgNode(pose, { ...size, style }) }],
});

const MARGIN = 24;
const TITLE_BAND = 52;
const HEADING_BAND = 38;
const CAPTION_BAND = 32;
const FONT = { title: 28, heading: 22, caption: 20 } as const;

interface Label {
  readonly x: number;
  readonly y: number;
  readonly size: number;
}

const label = (at: Label, text: string): SvgNode =>
  textEl(
    'text',
    {
      x: at.x,
      y: at.y,
      fill: '#111111',
      'font-family': 'Helvetica Neue, Helvetica, Arial, sans-serif',
      'font-size': at.size,
      'font-weight': at.size === FONT.caption ? 400 : 700,
    },
    text,
  );

const drawCell = (cell: Cell, x: number, height: number): SvgNode =>
  group({ transform: `translate(${x} ${HEADING_BAND})` }, [
    cell.figure,
    label({ x: 10, y: height + 20, size: FONT.caption }, cell.caption),
  ]);

const drawBlock = (block: Block, cell: Size, frame: Size): SvgNode[] => [
  ...block.cells.map((c, i) => drawCell(c, i * cell.width, cell.height)),
  label({ x: 10, y: 26, size: FONT.heading }, block.heading),
  el('rect', { x: 0, y: 0, ...frame, fill: 'none', stroke: '#b8b8b8', 'stroke-width': 1 }),
];

export const contactSheet = ({ title, columns, cell, blocks }: ContactSheet): string => {
  const cellsPerBlock = Math.max(...blocks.map((block) => block.cells.length));
  const frame = { width: cellsPerBlock * cell.width, height: HEADING_BAND + cell.height + CAPTION_BAND };
  const width = 2 * MARGIN + Math.min(columns, blocks.length) * frame.width;
  const height = 2 * MARGIN + TITLE_BAND + Math.ceil(blocks.length / columns) * frame.height;

  const placed = blocks.map((block, i) => {
    const x = MARGIN + (i % columns) * frame.width;
    const y = MARGIN + TITLE_BAND + Math.floor(i / columns) * frame.height;
    return group({ transform: `translate(${x} ${y})` }, drawBlock(block, cell, frame));
  });

  return serialize(
    el('svg', { xmlns: 'http://www.w3.org/2000/svg', viewBox: `0 0 ${width} ${height}`, width, height }, [
      el('rect', { x: 0, y: 0, width, height, fill: '#ffffff' }),
      label({ x: MARGIN, y: MARGIN + 28, size: FONT.title }, title),
      ...placed,
    ]),
  );
};
