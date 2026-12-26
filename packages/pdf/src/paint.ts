/** What fills a shape and what runs round it. */
import { numberOf, type SvgElement, wordOf } from './svg-tree.js';

const HEX = /^#(?:[\da-f]{3}|[\da-f]{6})$/i;

/** Enough to tell the 256 steps of a colour apart. */
const DECIMALS = 4;

const channelsOf = (hex: string): string[] => {
  const pairs = hex.length === 4 ? [...hex.slice(1)].map((digit) => digit + digit) : hex.slice(1).match(/../g) ?? [];
  return pairs.map((pair) => String(Number((parseInt(pair, 16) / 255).toFixed(DECIMALS))));
};

/** One number for a grey, so that a printer can take its black ink alone, else red, green and blue. */
const operandsOf = (color: string): readonly string[] => {
  if (!HEX.test(color)) throw new Error(`The PDF cannot show the colour "${color}". Write it as #rrggbb`);
  const channels = channelsOf(color);
  return new Set(channels).size === 1 ? channels.slice(0, 1) : channels;
};

export const setFill = (color: string, doc: PDFKit.PDFDocument): void => {
  const operands = operandsOf(color);
  doc.addContent(`${operands.join(' ')} ${operands.length === 1 ? 'g' : 'rg'}`);
};

/** What SVG takes. A PDF would take 10. */
const MITER_LIMIT = 4;

const setStroke = (color: string, element: SvgElement, doc: PDFKit.PDFDocument): void => {
  const operands = operandsOf(color);
  doc.addContent(`${operands.join(' ')} ${operands.length === 1 ? 'G' : 'RG'}`);
  doc.lineWidth(numberOf(element, 'stroke-width', 1)).miterLimit(MITER_LIMIT);
  doc.lineCap(wordOf(element, 'stroke-linecap', ['butt', 'round', 'square']));
  doc.lineJoin(wordOf(element, 'stroke-linejoin', ['miter', 'round', 'bevel']));
  const dashes = element.attributes['stroke-dasharray'];
  if (dashes !== undefined) doc.dash(dashes.split(/[\s,]+/).map(Number));
};

/** Nothing for a shape that nobody sees. */
const painterOf = (fill: string, stroke: string): 'fillAndStroke' | 'fill' | 'stroke' | undefined => {
  if (fill === 'none') return stroke === 'none' ? undefined : 'stroke';
  return stroke === 'none' ? 'fill' : 'fillAndStroke';
};

/** Draws an outline with the fill, the stroke and the opacity of its element. */
export const paint = (element: SvgElement, doc: PDFKit.PDFDocument, outline: () => void): void => {
  const { fill = '#000000', stroke = 'none' } = element.attributes;
  const painter = painterOf(fill, stroke);
  if (painter === undefined) return;
  const opacity = numberOf(element, 'opacity', 1);
  // A PDF would show the fill through the inner half of the stroke.
  if (painter === 'fillAndStroke' && opacity !== 1) throw new Error(`The PDF cannot show opacity of a <${element.name}> with both fill and stroke`);
  doc.save();
  if (opacity !== 1) doc.opacity(opacity);
  if (painter !== 'stroke') setFill(fill, doc);
  if (painter !== 'fill') setStroke(stroke, element, doc);
  outline();
  doc[painter]();
  doc.restore();
};
