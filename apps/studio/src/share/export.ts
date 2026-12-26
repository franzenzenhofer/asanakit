/** Everything a teacher can take out of the Studio as a file. Each of these makes one file, and hands nothing over. */
import { asanaPicture, PICTURE } from '../engine/asana-file.js';
import { checkedDocument } from '../engine/documents.js';
import { fileText } from '../engine/link-text.js';
import type { PaperPages } from '../engine/paper-pages.js';
import type { FigureView } from '../engine/render.js';
import type { Source } from '../engine/work.js';
import { fileName } from './file-name.js';
import { pngOf, type Size } from './picture.js';
import type { SavedFile } from './save-file.js';

export type ExportFault =
  /** The settings cannot be used, and nothing else says how the asana is drawn. */
  | { readonly code: 'no-style' }
  /** The picture has more pixels than this device can hold. */
  | { readonly code: 'too-large' }
  /** The sheet names `count` asanas in a version that is not on this device, and its file has to carry them. */
  | { readonly code: 'drawing-missing'; readonly count: number }
  /** The sheet needs more pages than are chosen for it. */
  | { readonly code: 'too-many-pages'; readonly wanted: number; readonly needed: number }
  /** What makes a PDF is loaded with the first one, and that did not come, mostly for want of a connection. */
  | { readonly code: 'not-loaded' }
  /** In the words of whoever refused, such as the font that lacks a character. */
  | { readonly code: 'failed'; readonly reason: string };

export type Exported = SavedFile | { readonly fault: ExportFault };

/** An A4 page at 300 dots per inch, as printers want it, has 8.7 million pixels. An iPhone paints up to 16.7 million. */
const DOTS_PER_INCH = 300;
const PAGE_SCALE = DOTS_PER_INCH / 96;

/** 1,800 by 2,400 pixels. */
const ASANA_SCALE = 3;

export const sheetPdf = async (name: string, { pages, tooMany }: PaperPages): Promise<Exported> => {
  if (tooMany !== undefined) return { fault: { code: 'too-many-pages', ...tooMany } };
  try {
    const { pagesToPdf } = await import('../engine/pdf.js');
    return { name: fileName(name, 'pdf'), content: await pagesToPdf(pages.map(({ svg }) => svg), name) };
  } catch (error) {
    // Every browser refuses an import or a fetch that does not arrive with this kind of error. The PDF writer never uses it.
    if (!(error instanceof TypeError)) throw error;
    console.error('asanakit Studio: the PDF writer was not loaded.', error);
    return { fault: { code: 'not-loaded' } };
  }
};

const picture = async (name: string, svg: string, size: Size): Promise<Exported> => {
  const content = await pngOf(svg, { width: Math.round(size.width), height: Math.round(size.height) });
  return content === undefined ? { fault: { code: 'too-large' } } : { name: fileName(name, 'png'), content };
};

/** One page as a picture. `index` counts from 0. */
export const pagePng = async (name: string, { pages, tooMany }: PaperPages, index: number): Promise<Exported> => {
  if (tooMany !== undefined) return { fault: { code: 'too-many-pages', ...tooMany } };
  const page = pages[index];
  if (page === undefined) throw new Error(`"${name}" has no page ${index + 1}`);
  const size = { width: page.width * PAGE_SCALE, height: page.height * PAGE_SCALE };
  return picture(pages.length === 1 ? name : `${name}, page ${index + 1}`, page.svg, size);
};

const pictured = (view: FigureView): string | undefined => {
  const { style } = view;
  return style && asanaPicture({ ...view, style });
};

export const asanaSvg = (view: FigureView): Exported => {
  const svg = pictured(view);
  return svg === undefined ? { fault: { code: 'no-style' } } : { name: fileName(view.pose.name, 'svg'), content: new Blob([svg], { type: 'image/svg+xml' }) };
};

/** `scale` is for pixels only: the picture stays the same. */
export const asanaPng = async (view: FigureView, scale = ASANA_SCALE): Promise<Exported> => {
  const svg = pictured(view);
  return svg === undefined ? { fault: { code: 'no-style' } } : picture(view.pose.name, svg, { width: PICTURE.width * scale, height: PICTURE.height * scale });
};

/**
 * The asana or the sheet itself, whole, with everything that is needed to draw it anywhere. It has the name of its id, as
 * the files of the library have, and not that of its title: the id is what it is known by when it comes back.
 */
export const documentFile = async (source: Source): Promise<Exported> => {
  const { id, kind } = checkedDocument(source.text);
  const file = await fileText(source);
  return 'fault' in file ? file : { name: fileName(id, `${kind}.yaml`), content: new Blob([file.text], { type: 'application/yaml' }) };
};
