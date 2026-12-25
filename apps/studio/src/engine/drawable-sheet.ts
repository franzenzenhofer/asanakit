import { completeSheet, FormatError, resolveSheet, type SheetSpec, type SheetSpecInput } from '@franzenzenhofer/asanakit-engine';
import type { DocumentFault } from './documents.js';
import { withWholeVariations, type BaseFault, type FindText, type PinFault } from './identity.js';
import { libraryText } from './library-text.js';
import { bundledLibrary } from './library.js';

/** A sheet that can be laid out and drawn, or why not. */
export type DrawableSheet = { readonly sheet: SheetSpec } | { readonly fault: DocumentFault | BaseFault | PinFault };

/**
 * The sheet with every asana whole that a step shows: the variations are put together with their bases, which the session or
 * the record has or the library, and the pins are looked up in the library. A sheet is edited and stored without this. The
 * variations come first and by the texts, because two of them may be made from two versions of one asana.
 */
export const drawableSheet = async (document: SheetSpecInput, bases: readonly string[]): Promise<DrawableSheet> => {
  const whole = await withWholeVariations(document, [...bases.map((text): FindText => () => Promise.resolve(text)), libraryText]);
  if ('fault' in whole) return whole;
  try {
    return { sheet: completeSheet((await resolveSheet(whole.sheet, bundledLibrary())).sheet) };
  } catch (error) {
    if (error instanceof FormatError) return { fault: { code: 'format', problems: error.problems } };
    throw error;
  }
};
