import { ITALIC, REGULAR, SEMIBOLD } from './font.js';
import type { Style } from './styles.js';
import { group, type SvgNode } from './svg.js';
import { drawText, fitText, LINE_STEP, PARAGRAPH_GAP, type TextBlock } from './text.js';

/** The words around a figure: its names above and the teaching cues below. */
interface Written {
  readonly title?: string;
  readonly sanskrit?: string | undefined;
  readonly cues: readonly string[];
}

interface Canvas {
  readonly width: number;
  readonly height: number;
}

interface PlacedBlock {
  readonly block: TextBlock;
  /** The middle of every line, and the height of the first baseline. */
  readonly at: readonly [x: number, y: number];
}

export interface Words {
  readonly title?: PlacedBlock;
  readonly sanskrit?: PlacedBlock;
  readonly caption?: PlacedBlock;
  /** The height above the figure that belongs to the names, and the one below it that belongs to the cues. */
  readonly titleBand: number;
  readonly captionBand: number;
}

/** Text does not get smaller than this share of its normal size, unless it would take the room of the figure. */
const MIN_SHRINK = 0.6;

/** A sheet prints the number of a step in the top left corner of its picture, so a title leaves the corners free. */
const TITLE_WIDTH = 0.74;

/** Leaves room for the letters of a browser that does not have the font: they can be wider. */
const TEXT_WIDTH = 0.88;

/** In sizes of the title, as are the baselines and the band. */
const SANSKRIT_SIZE = 0.55;
const TITLE_BASELINE = 1.15;
const TITLE_BAND = 2.4;
const SANSKRIT_BASELINE = 2;

/** Below the last line of a title that reaches lower than usual, in sizes of the Sanskrit name. */
const SANSKRIT_STEP = 1.5;

/** Below the last baseline of the names, in sizes of the title. */
const TITLE_FOOT = TITLE_BAND - SANSKRIT_BASELINE;

/** Names and cues grow to these shares of the height at most, so the figure always keeps a fifth. */
const MAX_TITLE = 0.15;
const MAX_SANSKRIT = 0.1;
const MAX_CAPTION = 0.4;

/** The share of the height that cues keep to by getting smaller. */
const CAPTION_HEIGHT = 0.3;

/** From the last baseline of one text to the first of the next. */
const PARAGRAPH_STEP = LINE_STEP + PARAGRAPH_GAP;

const lastBaseline = ({ block, at }: PlacedBlock): number => at[1] + (block.lines.at(-1)?.dy ?? 0);

const placeTitle = (name: string, { width, height }: Canvas, size: number): PlacedBlock => {
  const block = fitText([name], {
    face: SEMIBOLD,
    size,
    minSize: size * MIN_SHRINK,
    width: width * TITLE_WIDTH,
    height: size * LINE_STEP,
    maxHeight: height * MAX_TITLE,
  });
  return { block, at: [width / 2, block.size * TITLE_BASELINE] };
};

const placeSanskrit = (name: string, { width, height }: Canvas, title: PlacedBlock, titleSize: number): PlacedBlock => {
  const size = titleSize * SANSKRIT_SIZE;
  const block = fitText([name], {
    face: ITALIC,
    size,
    minSize: size * MIN_SHRINK,
    width: width * TEXT_WIDTH,
    height: size * LINE_STEP,
    maxHeight: height * MAX_SANSKRIT,
  });
  return { block, at: [width / 2, Math.max(titleSize * SANSKRIT_BASELINE, lastBaseline(title) + block.size * SANSKRIT_STEP)] };
};

const placeCaption = (cues: readonly string[], { width, height }: Canvas, size: number): PlacedBlock => {
  const block = fitText(cues, {
    face: REGULAR,
    size,
    minSize: size * MIN_SHRINK,
    width: width * TEXT_WIDTH,
    height: height * CAPTION_HEIGHT,
    maxHeight: height * MAX_CAPTION,
  });
  const lines = block.lines.at(-1)?.dy ?? 0;
  return { block, at: [width / 2, height - lines - block.size * PARAGRAPH_STEP] };
};

/** Where every word of a picture stands. The figure gets what is left between the two bands. */
export const layoutWords = ({ title: name, sanskrit: sanskritName, cues }: Written, canvas: Canvas, style: Style): Words => {
  const titleSize = style.text.titleSize * canvas.height;
  const title = name === undefined ? undefined : placeTitle(name, canvas, titleSize);
  const sanskrit =
    title === undefined || sanskritName === undefined ? undefined : placeSanskrit(sanskritName, canvas, title, titleSize);
  const caption = cues.length === 0 ? undefined : placeCaption(cues, canvas, style.text.captionSize * canvas.height);
  const lowestName = sanskrit ?? title;

  return {
    ...(title === undefined ? {} : { title }),
    ...(sanskrit === undefined ? {} : { sanskrit }),
    ...(caption === undefined ? {} : { caption }),
    titleBand:
      lowestName === undefined ? 0 : Math.max(titleSize * TITLE_BAND, lastBaseline(lowestName) + titleSize * TITLE_FOOT),
    captionBand: caption === undefined ? 0 : canvas.height - caption.at[1] + caption.block.size,
  };
};

const drawPlaced = (placed: PlacedBlock | undefined, fill: string, style: Style): SvgNode[] =>
  placed === undefined
    ? []
    : drawText(placed.block, placed.at, { 'text-anchor': 'middle', fill, 'font-family': style.text.fontFamily });

const layer = (name: string, lines: readonly SvgNode[]): SvgNode[] =>
  lines.length === 0 ? [] : [group({ 'data-layer': name }, lines)];

export const titleLayer = ({ title, sanskrit }: Words, style: Style): SvgNode[] =>
  layer('title', [...drawPlaced(title, style.text.color, style), ...drawPlaced(sanskrit, style.text.muted, style)]);

export const captionLayer = ({ caption }: Words, style: Style): SvgNode[] =>
  layer('caption', drawPlaced(caption, style.text.muted, style));
