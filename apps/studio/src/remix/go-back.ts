import type { DocumentKind } from '../engine/documents.js';
import { forkWork, variationOf, writeWork, type Work } from '../engine/work.js';

/**
 * "Go back to the original": it says again what the original says, and stays the same object of the teacher. Its id, its name,
 * its author and the trail are its own and no difference from the original.
 */
export const goneBack = async <Kind extends DocumentKind>(mine: Work<Kind>, original: Work<Kind>): Promise<Work<Kind>> => {
  const { id, name, by, derivedFrom } = mine.document;
  const copy = mine.base === undefined
    ? await forkWork(original, { id, name })
    : await variationOf(original as Work<'pose'>, { id, name }) as Work<Kind>;
  const document = { ...copy.document, by, derivedFrom };
  return { ...copy, document, text: writeWork(document, copy.base) };
};
