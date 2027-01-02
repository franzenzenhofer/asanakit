/** Every bundled sheet in every style: the PDF has what the SVG has. */
import { bundledLibrary, readFontFile } from '@franzenzenhofer/asanakit';
import { layoutSheet, type PaperId, PAPERS, renderSheetPages, resolveSheet, type SheetSpec, STYLE_IDS, type StyleId } from '@franzenzenhofer/asanakit-engine';
import { sheetToPdf } from '@franzenzenhofer/asanakit-pdf';
import { getDocumentProxy } from 'unpdf';
import { describe, expect, test } from 'vitest';
import { breathe } from '../render/breathe.js';
import { sheetsFor } from '../sample.js';
import { paintedInPdf, paintedInSvg } from './painted.js';

// The longest one draws 89 steps in the style anatomy twice, 6.4 MB of SVG, and reads all of it back: 7 seconds alone, four times that beside the other tests.
const library = bundledLibrary();
const sheets = sheetsFor(import.meta.url).map(({ id }) => id);

const printed = async (id: string, print: { style?: StyleId; paper?: PaperId } = {}): Promise<SheetSpec> => {
  const authored = library.sheets.get(id);
  if (authored === undefined) throw new Error(`no sheet ${id}`);
  const { sheet } = await resolveSheet(authored, library);
  return { ...sheet, print: { ...sheet.print, ...print, show: { ...sheet.print.show, cues: true } } };
};

const pdfOf = async (sheet: SheetSpec): Promise<Uint8Array> => (await sheetToPdf(sheet, { readFont: readFontFile })).pdf;

describe.each(sheets)('%s', (id) => {
  test.each(STYLE_IDS)('in the style %s has every shape and every text of its pages, in their order', async (style) => {
    const sheet = await printed(id, { style });
    const inPdf = await paintedInPdf(await pdfOf(sheet));
    await breathe();
    expect(inPdf).toEqual(renderSheetPages(layoutSheet(sheet)).map(paintedInSvg));
  });

  test.each(['a4', 'letter'] as const)('on %s has pages of exactly that size', async (paper) => {
    const document = await getDocumentProxy(await pdfOf(await printed(id, { paper })));
    const { view } = await document.getPage(document.numPages);
    const { widthMm, heightMm } = PAPERS[paper];
    expect(view.map((points) => (points / 72) * 25.4)).toEqual([0, 0, expect.closeTo(widthMm, 5), expect.closeTo(heightMm, 5)]);
  });
});

test('long names in Sanskrit are found whole in the text of the Primary Series', async () => {
  const pages = await paintedInPdf(await pdfOf(await printed('ashtanga-primary')));
  const text = pages.flatMap(({ texts }) => texts).join('\n');
  expect(text).toContain('Vīrabhadrāsana');
  expect(text).toContain('Paścimottānāsana');
});
