/** The words of an annotation: how they are broken into lines, and on which side of their mark they stand. */
import type { Bounds } from '../core/types.js';
import { add, scale, type Vec2 } from '../core/vec2.js';
import type { ViewSkeleton } from './camera.js';
import { REGULAR } from './font.js';
import type { Style } from './styles.js';
import { fitText, type TextBlock } from './text.js';
import { measureText } from './text-width.js';

/** A text with its place in the camera's view. All lengths are in statures. */
export interface PlacedText {
  readonly block: TextBlock;
  /** The point of the box the lines are aligned to: its left end, its middle or its right end, at half its height. */
  readonly at: Vec2;
  readonly anchor: 'start' | 'middle' | 'end';
}

/**
 * The longest line of an annotation, in font sizes: about 20 letters. Every figure of a sheet has the scale of the one
 * that needs the most room, so one long label on a single line would make all of them tiny.
 */
const LINE_WIDTH = 10;

/** So steep a direction, or a steeper one, moves the text all the way to the side of its point. */
const FULL_SHIFT = 1 / 3;

/** Closer to the middle of the figure than this, in statures, a point is on neither side of it. */
const MIDDLE = 1e-6;

const blockOf = (text: string, { annotation: { fontSize } }: Style): TextBlock =>
  fitText([text], {
    face: REGULAR, size: fontSize, minSize: fontSize, width: LINE_WIDTH * fontSize, height: Infinity, maxHeight: Infinity,
  });

const widthOf = ({ lines, face, size }: TextBlock): number =>
  Math.max(0, ...lines.map(({ text }) => measureText(text, face, size)));

const shiftOf = (part: number): number => Math.max(-1, Math.min(1, part / FULL_SHIFT));

/** Put a text beside a point, on the side `direction` (of length 1) leads to, so that it runs away from the mark. */
export const textBeside = (text: string, point: Vec2, direction: Vec2, style: Style): PlacedText => {
  const block = blockOf(text, style);
  const [across, up] = [shiftOf(direction[0]), shiftOf(direction[1])];
  const anchor = across === 1 ? 'start' : across === -1 ? 'end' : 'middle';
  const sideways = anchor === 'middle' ? (across * widthOf(block)) / 2 : 0;
  return { block, at: add(point, [sideways, (up * block.height) / 2]), anchor };
};

export const textBounds = ({ block, at: [x, y], anchor }: PlacedText): Bounds => {
  const width = widthOf(block);
  const minX = x - { start: 0, middle: width / 2, end: width }[anchor];
  return { minX, maxX: minX + width, minY: y - block.height / 2, maxY: y + block.height / 2 };
};

/** Sideways, away from the middle of the figure. In the mirrored pose that is the other side. */
export const outward = ([x]: Vec2, { bounds }: ViewSkeleton): Vec2 =>
  x < (bounds.minX + bounds.maxX) / 2 - MIDDLE ? [-1, 0] : [1, 0];

/**
 * The side of a line its text stands on, given one of the two directions at right angles to it: above a line that lies,
 * outward from one that stands. Which end of the line was named first does not matter, so a mirrored pose is lettered
 * as the mirror image. A line that points at the camera has no such direction, and its text goes outward.
 */
export const clearSide = (normal: Vec2, at: Vec2, skeleton: ViewSkeleton): Vec2 => {
  const [x, y] = normal;
  const away = outward(at, skeleton);
  if (x === 0 && y === 0) return away;
  const lies = Math.abs(y) > Math.abs(x) + MIDDLE;
  return (lies ? y : x * away[0]) < 0 ? scale(normal, -1) : normal;
};
