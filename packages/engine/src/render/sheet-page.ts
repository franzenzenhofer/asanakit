import type { ExpandedStep } from '../format/steps.js';
import type { Breath } from '../format/vocabulary.js';
import { renderSvgNode } from './scene.js';
import type { PagedLayout, PlacedPose, PlacedSection, SheetPageLayout } from './sheet-cells.js';
import { pictureOptions, printedPose } from './sheet-figure.js';
import { resolveStyle, type Style } from './styles.js';
import { el, group, serialize, textEl, type SvgNode } from './svg.js';

const BREATH_GLYPH = { inhale: '▲', exhale: '▼', hold: '■', free: '~' } as const satisfies Record<Breath, string>;

const captionText = (step: ExpandedStep): string => {
  const parts: string[] = [];
  if (step.breath !== undefined) parts.push(BREATH_GLYPH[step.breath]);
  if (step.count !== undefined && step.count > 1) parts.push(`×${step.count}`);
  if (step.side !== 'none') parts.push(step.side === 'left' ? 'L' : 'R');
  return parts.join('  ');
};

interface TextSpec {
  readonly x: number;
  readonly y: number;
  /** In mm of print. */
  readonly size: number;
  readonly fill: string;
  readonly extra?: Record<string, string | number>;
}

/** What every part of a page is drawn with. */
interface Page {
  readonly layout: PagedLayout;
  readonly style: Style;
  /** The number of the page, from 1. */
  readonly number: number;
}

const text = ({ x, y, size, fill, extra }: TextSpec, { layout, style }: Page, content: string): SvgNode =>
  textEl(
    'text',
    { x, y, fill, 'font-family': style.text.fontFamily, 'font-size': size * layout.print, ...extra },
    content,
  );

const poseCell = (cell: PlacedPose, page: Page): SvgNode => {
  const { layout, style } = page;
  const { look, captionBand, print } = layout;
  const size = { width: cell.width, height: cell.height - captionBand };
  const figure = renderSvgNode(printedPose(cell.step, look), {
    ...pictureOptions(cell.skeleton, look, size),
    stand: cell.stand,
  });

  const number: TextSpec = { x: 1.2 * print, y: 3.2 * print, size: 3, fill: style.text.muted, extra: { 'font-weight': 600 } };
  const below: TextSpec = {
    x: cell.width / 2, y: cell.height - 1.4 * print, size: 2.8, fill: style.text.muted, extra: { 'text-anchor': 'middle' },
  };
  const caption = look.show.breath ? captionText(cell.step) : '';

  return group({ transform: `translate(${cell.x} ${cell.y})`, 'data-cell': String(cell.index) }, [
    figure,
    ...(look.show.numbers ? [text(number, page, String(cell.index))] : []),
    ...(caption === '' ? [] : [text(below, page, caption)]),
  ]);
};

const sectionCell = (cell: PlacedSection, page: Page): SvgNode => {
  const { layout, style } = page;
  const name = { x: cell.x, y: cell.y + cell.height * 0.72, size: 4.2, fill: style.text.color, extra: { 'font-weight': 700 } };
  return group({ 'data-section': cell.name }, [
    text(name, page, cell.name),
    el('line', {
      x1: cell.x,
      y1: cell.y + cell.height,
      x2: cell.x + cell.width,
      y2: cell.y + cell.height,
      stroke: style.text.muted,
      'stroke-width': 0.25 * layout.print,
    }),
  ]);
};

/** On page 1, if the sheet has a heading. */
const header = (page: Page): SvgNode[] => {
  const { layout, style, number } = page;
  const { look, margin, headerInset, print } = layout;
  if (number !== 1 || look.heading === undefined) return [];
  const corner = margin + headerInset;
  const heading = { x: corner, y: corner + 6 * print, size: 6.5, fill: style.text.color, extra: { 'font-weight': 700 } };
  const below = { x: corner, y: corner + 11.5 * print, size: 3, fill: style.text.muted };
  return [
    group({ 'data-layer': 'header' }, [
      text(heading, page, look.heading),
      ...(look.description === undefined ? [] : [text(below, page, look.description)]),
    ]),
  ];
};

const footer = (page: Page): SvgNode[] => {
  const { layout, style, number } = page;
  const { look, size, margin, footerBand } = layout;
  if (footerBand === 0) return [];
  const line = { y: size.height - margin * 0.5, size: 2.8, fill: style.text.muted };
  const pageNumber = { ...line, x: size.width - margin, extra: { 'text-anchor': 'end' } };
  return [
    group({ 'data-layer': 'footer' }, [
      ...(look.footer === undefined ? [] : [text({ ...line, x: margin }, page, look.footer)]),
      text(pageNumber, page, `${number} / ${layout.pages.length}`),
    ]),
  ];
};

const renderPage = (layout: PagedLayout, { page: number, cells }: SheetPageLayout): SvgNode => {
  const { size: { width, height, unit }, look: { drawing } } = layout;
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
      ...header(page),
      ...cells.map((cell) => (cell.kind === 'pose' ? poseCell(cell, page) : sectionCell(cell, page))),
      ...footer(page),
    ],
  );
};

/** Every page of a sheet as a standalone SVG document, ready to print or rasterize: the preview is the printout. */
export const renderSheetPages = (layout: PagedLayout): string[] =>
  layout.pages.map((page) => serialize(renderPage(layout, page)));
