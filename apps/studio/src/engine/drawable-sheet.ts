import { completeSheet, FormatError, resolveSheet, type SheetSpec, type SheetSpecInput } from '@franzenzenhofer/asanakit-engine';
import type { DocumentFault } from './documents.js';
import { withWholeVariations, type BaseFault, type FindText, type PinFault } from './identity.js';
import { libraryText } from './library-text.js';
import { bundledLibrary } from './library.js';
import { siteVersions, type Versions } from './versions.js';

/** A sheet that can be laid out and drawn, or why not. */
export type DrawableSheet = { readonly sheet: SheetSpec } | {
  readonly fault: DocumentFault | BaseFault | PinFault;
  /** The ids of the asanas of the Library whose drawing could not be fetched. Another try can help. */
  readonly notLoaded: readonly string[];
};

/** Where the base of a variation may be: with the sheet, among the older drawings that were fetched, or in the Library. */
export const placesWith = (bases: readonly string[], versions: Versions): readonly FindText[] =>
  [...bases.map((text): FindText => () => Promise.resolve(text)), ...versions.places(), libraryText];

/** With what this page has already, so nothing is fetched. */
export const drawableHere = async (document: SheetSpecInput, bases: readonly string[], versions: Versions): Promise<DrawableSheet> => {
  const whole = await withWholeVariations(document, placesWith(bases, versions));
  if ('fault' in whole) return { ...whole, notLoaded: [] };
  try {
    return { sheet: completeSheet((await resolveSheet(whole.sheet, { ...bundledLibrary(), versions: versions.poses() })).sheet) };
  } catch (error) {
    if (error instanceof FormatError) return { fault: { code: 'format', problems: error.problems }, notLoaded: [] };
    throw error;
  }
};

/**
 * The sheet with every asana whole that a step shows: the variations are put together with their bases, which the session or
 * the record has or the library, and the pins are looked up in the library. A drawing from before a change is fetched. A sheet
 * is edited and stored without this. The variations come first and by the texts, because two of them may be made from two
 * versions of one asana.
 */
export const drawableSheet = async (document: SheetSpecInput, bases: readonly string[], versions = siteVersions): Promise<DrawableSheet> => {
  const here = await drawableHere(document, bases, versions);
  if ('sheet' in here) return here;
  const notLoaded = (await versions.bring(document)).map(({ id }) => id);
  const again = await drawableHere(document, bases, versions);
  return 'sheet' in again ? again : { ...again, notLoaded };
};
