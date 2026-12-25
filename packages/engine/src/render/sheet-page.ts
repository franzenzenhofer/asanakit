import { renderSvgNode } from './scene.js';
import { pageNumber } from './sheet-bands.js';
import type { PagedLayout, PlacedPose, PlacedSection, SheetPageLayout } from './sheet-cells.js';
import { pictureOptions, printedPose } from './sheet-figure.js';
import { drawPrintedText, type PrintedText } from './sheet-text.js';
import { resolveStyle, type Style } from './styles.js';
import { el, group, serialize, textEl, type SvgNode } from './svg.js';

/** What every part of a page is drawn with. */
interface Page {
  readonly layout: PagedLayout;
  readonly style: Style;
  /** The number of the page, from 1. */
  readonly number: number;
}

const layer = (name: string, texts: readonly PrintedText[], { style }: Page): SvgNode[] =>
  texts.length === 0 ? [] : [group({ 'data-layer': name }, texts.flatMap((text) => drawPrintedText(text, style)))];

const stepNumber = (index: number, { layout: { print }, style: { text } }: Page): SvgNode =>
  textEl('text', {
    x: 1.2 * print, y: 3.2 * print, fill: text.muted, 'font-family': text.fontFamily, 'font-size': 3 * print, 'font-weight': 600,
  }, String(index));

const poseCell = (cell: PlacedPose, page: Page): SvgNode => {
  const { look } = page.layout;
  const figure = renderSvgNode(printedPose(cell.step, look), { ...pictureOptions(cell.skeleton, look, cell), stand: cell.stand });
  return group({ transform: `translate(${cell.x} ${cell.y})`, 'data-cell': String(cell.index) }, [
    figure,
    ...(look.show.numbers ? [stepNumber(cell.index, page)] : []),
    ...layer('names', cell.names, page),
    ...layer('words', cell.words, page),
  ]);
};

const sectionCell = ({ x, y, width, height, name, texts }: PlacedSection, { layout, style }: Page): SvgNode =>
  group({ 'data-section': name }, [
    ...texts.flatMap((text) => drawPrintedText(text, style)),
    el('line', { x1: x, y1: y + height, x2: x + width, y2: y + height, stroke: style.text.muted, 'stroke-width': 0.25 * layout.print }),
  ]);

const footer = (page: Page): SvgNode[] => {
  const { size, margin, footerBand, footer: words, pages, print } = page.layout;
  if (footerBand === 0) return [];
  const room = { x: margin, y: size.height - margin / 2, width: size.width - 2 * margin, maxHeight: footerBand, print };
  return layer('footer', [...words, pageNumber(page.number, pages.length, room)], page);
};

const renderPage = (layout: PagedLayout, { page: number, cells }: SheetPageLayout): SvgNode => {
  const { size: { width, height, unit }, look: { drawing }, header } = layout;
  const style = resolveStyle(drawing.style, drawing.styleOverride);
  const page = { layout, style, number };
  return el(
    'svg',
    {
      xmlns: 'http://www.w3.org/2000/svg',
      viewBox: `0 0 ${width} ${height}`,
      width: `${width}${unit}`,
      height: `${height}${unit}`,
      'data-sheet-page': number,
    },
    [
      el('rect', { x: 0, y: 0, width, height, fill: drawing.background ?? style.background }),
      ...(number === 1 ? layer('header', header, page) : []),
      ...cells.map((cell) => (cell.kind === 'pose' ? poseCell(cell, page) : sectionCell(cell, page))),
      ...footer(page),
    ],
  );
};

/** Every page of a sheet as a standalone SVG document, ready to print or rasterize: the preview is the printout. */
export const renderSheetPages = (layout: PagedLayout): string[] =>
  layout.pages.map((page) => serialize(renderPage(layout, page)));
