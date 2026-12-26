/** The pages of a sheet as one PDF. Only an export loads this file, and the writer and the fonts with it. */
import bold from '@franzenzenhofer/asanakit-engine/fonts/SourceSans3-Bold.ttf';
import italic from '@franzenzenhofer/asanakit-engine/fonts/SourceSans3-It.ttf';
import regular from '@franzenzenhofer/asanakit-engine/fonts/SourceSans3-Regular.ttf';
import semibold from '@franzenzenhofer/asanakit-engine/fonts/SourceSans3-Semibold.ttf';
import { svgToPdf } from '@franzenzenhofer/asanakit-pdf';

const ADDRESSES: Readonly<Record<string, string>> = {
  'SourceSans3-Bold.ttf': bold, 'SourceSans3-It.ttf': italic, 'SourceSans3-Regular.ttf': regular, 'SourceSans3-Semibold.ttf': semibold,
};

const readFont = async (file: string): Promise<Uint8Array> => {
  const address = ADDRESSES[file];
  if (address === undefined) throw new Error(`The Studio has no font ${file}`);
  const answer = await fetch(address);
  if (!answer.ok) throw new Error(`The font ${file} could not be loaded (${answer.status})`);
  return new Uint8Array(await answer.arrayBuffer());
};

/** `pages` are the pictures that the preview shows, so the PDF cannot differ from it. */
export const pagesToPdf = async (pages: readonly string[], title: string): Promise<Blob> =>
  new Blob([await svgToPdf(pages, { title, readFont })], { type: 'application/pdf' });
