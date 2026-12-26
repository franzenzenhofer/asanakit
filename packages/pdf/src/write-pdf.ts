/** From the pages as SVG to the bytes of the file. Only `pdf.ts` loads this, together with pdfkit. */
import { toBytes } from 'pdfkit/output';
import { drawInto, type Size } from './draw-svg.js';
import { type Faces, readFaces } from './fonts.js';
import type { PdfOptions } from './options.js';
import { SameBytesDocument } from './same-bytes.js';
import { readSvg, type SvgElement } from './svg-tree.js';

/** A PDF counts in points, 72 to an inch. A pixel of an SVG is 1/96 of an inch, with its unit or without. */
const POINTS: Readonly<Record<string, number>> = { mm: 72 / 25.4, px: 72 / 96, '': 72 / 96 };

const LENGTH = /^(\d+(?:\.\d+)?)(mm|px|)$/;

const pointsOf = ({ attributes }: SvgElement, side: 'width' | 'height'): number => {
  const written = attributes[side] ?? '';
  const [, amount, unit = ''] = LENGTH.exec(written) ?? [];
  const points = POINTS[unit];
  if (amount !== undefined && points !== undefined) return Number(amount) * points;
  throw new Error(`The PDF needs the ${side} of a page in mm or px, not "${written}"`);
};

const textsIn = (element: SvgElement): SvgElement[] =>
  (element.text === '' ? element.children.flatMap(textsIn) : [element]);

const drawPages = (pages: readonly SvgElement[], faces: Faces, title: string): Promise<Uint8Array<ArrayBuffer>> => {
  const doc = new SameBytesDocument(title);
  const bytes = toBytes(doc);
  for (const [file, font] of faces) doc.registerFont(file, font);
  for (const page of pages) {
    const size: Size = { width: pointsOf(page, 'width'), height: pointsOf(page, 'height') };
    doc.addPage({ size: [size.width, size.height], margin: 0 });
    drawInto(page, size, doc);
  }
  doc.end();
  return bytes;
};

export const writePdf = async (svgs: readonly string[], { title, readFont }: PdfOptions): Promise<Uint8Array<ArrayBuffer>> => {
  if (svgs.length === 0) throw new Error('A PDF needs at least one page');
  const pages = svgs.map(readSvg);
  return drawPages(pages, await readFaces(pages.flatMap(textsIn), readFont), title);
};
