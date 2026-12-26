/** Draws the elements of an SVG into a PDF. Lengths stay those of the SVG: each `<svg>` scales its room once. */
import { drawText } from './draw-text.js';
import { paint } from './paint.js';
import { type ElementName, numberOf, type SvgElement } from './svg-tree.js';

type Draw = (element: SvgElement, doc: PDFKit.PDFDocument) => void;

export interface Size {
  readonly width: number;
  readonly height: number;
}

const viewBoxOf = ({ attributes: { viewBox = '' } }: SvgElement): { left: number; top: number } & Size => {
  const [left = NaN, top = NaN, width = NaN, height = NaN, ...more] = viewBox.split(/[\s,]+/).map(Number);
  if (Number.isFinite(left + top) && width > 0 && height > 0 && more.length === 0) return { left, top, width, height };
  throw new Error(`The PDF needs the viewBox of an <svg> as four numbers, not "${viewBox}"`);
};

/** An `<svg>` in this room: whole, in the middle, and cut off at the edges of the room, as a browser does it. */
export const drawInto = (element: SvgElement, { width, height }: Size, doc: PDFKit.PDFDocument): void => {
  const box = viewBoxOf(element);
  const scale = Math.min(width / box.width, height / box.height);
  doc.save().rect(0, 0, width, height).clip();
  doc.translate((width - box.width * scale) / 2 - box.left * scale, (height - box.height * scale) / 2 - box.top * scale).scale(scale);
  drawAll(element.children, doc);
  doc.restore();
};

const TRANSLATE = /^translate\((-?[\d.]+)[ ,]+(-?[\d.]+)\)$/;

const drawGroup: Draw = ({ attributes: { transform }, children }, doc) => {
  if (transform === undefined) return drawAll(children, doc);
  const [, x, y] = TRANSLATE.exec(transform) ?? [];
  if (x === undefined) throw new Error(`The PDF cannot show transform="${transform}". It can show: translate(x y)`);
  doc.save().translate(Number(x), Number(y));
  drawAll(children, doc);
  doc.restore();
};

const PATH_DATA = /^[MLHVCSQTAZ\d\s,.e+-]*$/i;

const drawPath: Draw = (element, doc) => {
  const { d = '' } = element.attributes;
  if (!PATH_DATA.test(d)) throw new Error(`The PDF cannot read the path "${d}"`);
  // An empty path shows nothing, and a PDF must not paint without one.
  if (d.trim() !== '') paint(element, doc, () => doc.path(d));
};

const drawLine: Draw = (element, doc) => {
  // A line has no inside, so SVG never fills it.
  const unfilled = { ...element, attributes: { ...element.attributes, fill: 'none' } };
  paint(unfilled, doc, () => {
    doc.moveTo(numberOf(element, 'x1', 0), numberOf(element, 'y1', 0)).lineTo(numberOf(element, 'x2', 0), numberOf(element, 'y2', 0));
  });
};

const sizeOf = (element: SvgElement): Size => ({ width: numberOf(element, 'width'), height: numberOf(element, 'height') });

const drawRect: Draw = (element, doc) => {
  const { width, height } = sizeOf(element);
  paint(element, doc, () => doc.rect(numberOf(element, 'x', 0), numberOf(element, 'y', 0), width, height));
};

const drawCircle: Draw = (element, doc) =>
  paint(element, doc, () => doc.circle(numberOf(element, 'cx', 0), numberOf(element, 'cy', 0), numberOf(element, 'r')));

const DRAW: Readonly<Record<ElementName, Draw>> = {
  svg: (element, doc) => drawInto(element, sizeOf(element), doc),
  g: drawGroup,
  rect: drawRect,
  circle: drawCircle,
  line: drawLine,
  path: drawPath,
  text: drawText,
};

const drawAll = (elements: readonly SvgElement[], doc: PDFKit.PDFDocument): void => {
  for (const element of elements) DRAW[element.name](element, doc);
};
