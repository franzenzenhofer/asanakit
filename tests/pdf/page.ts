/** Built by `bytes.browser.test.ts` into the module of a page, which gets the font from the server of that page. */
import type { SheetSpec } from '@franzenzenhofer/asanakit-engine';
import { sheetToPdf } from '@franzenzenhofer/asanakit-pdf';

const readFont = async (file: string): Promise<Uint8Array> => {
  const answer = await fetch(`/${file}`);
  if (!answer.ok) throw new Error(`${file}: ${answer.status}`);
  return new Uint8Array(await answer.arrayBuffer());
};

/** The bytes as numbers: what leaves a page must be plain data. */
export const bytesOf = async (sheet: SheetSpec): Promise<number[]> => [...(await sheetToPdf(sheet, { readFont })).pdf];
