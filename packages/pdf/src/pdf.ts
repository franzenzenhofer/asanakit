import { layoutSheet, renderSheetPages, type SheetSpec } from '@franzenzenhofer/asanakit-engine';
import type { PdfOptions, SheetPdfOptions } from './options.js';

/**
 * Pictures of the engine as the pages of one PDF, each as large as its picture says. The PDF shows what the SVG shows: what it
 * cannot show is an error. The PDF writer is loaded by the first call, so an import of this package costs a page nothing.
 */
export const svgToPdf = async (pages: readonly string[], options: PdfOptions): Promise<Uint8Array<ArrayBuffer>> => {
  const { writePdf } = await import('./write-pdf.js');
  return writePdf(pages, options);
};

/** A sheet, which must carry its poses, on its paper: the pages of `renderSheetPages` as one PDF with the name of the sheet. */
export const sheetToPdf = async (sheet: SheetSpec, { readFont, skeletons }: SheetPdfOptions): Promise<Uint8Array<ArrayBuffer>> =>
  svgToPdf(renderSheetPages(layoutSheet(sheet, skeletons)), { title: sheet.name, readFont });
