import { faceOf } from './fonts.js';
import { setFill } from './paint.js';
import { numberOf, type SvgElement, wordOf } from './svg-tree.js';

/** The share of its width that a text stands to the left of its place. */
const BEFORE = { start: 0, middle: 0.5, end: 1 } as const;

/** What stands at the height a text names: the foot of its letters, or half the height of an x, as in a browser. */
const BASELINE = { auto: 'alphabetic', middle: 'svg-middle' } as const;

/** Any list of features makes pdfkit set a line as one. Without it every word is set alone, and a letter loses its kerning to a space. */
const WHOLE_LINE = { features: [] };

/** One line of text, as text: a reader can search and copy it. The faces are registered under the names of their files. */
export const drawText = (element: SvgElement, doc: PDFKit.PDFDocument): void => {
  const { text, attributes: { fill = '#000000' } } = element;
  if (text === '') return;
  doc.font(faceOf(element).file, numberOf(element, 'font-size'));
  const before = BEFORE[wordOf(element, 'text-anchor', ['start', 'middle', 'end'])] * doc.widthOfString(text, WHOLE_LINE);
  const baseline = BASELINE[wordOf(element, 'dominant-baseline', ['auto', 'middle'])];
  doc.save();
  setFill(fill, doc);
  doc.text(text, numberOf(element, 'x', 0) - before, numberOf(element, 'y', 0), { ...WHOLE_LINE, lineBreak: false, baseline });
  doc.restore();
};
