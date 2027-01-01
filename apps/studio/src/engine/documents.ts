import { FormatError, isPin, isVariation, parseDocument, type AnyPose, type ContentHash, type DocumentOf, type Problem } from '@franzenzenhofer/asanakit-engine';
import { createCache } from './cache.js';

export type { ContentHash };

export { FORMAT_VERSION, isDocumentText, textOfFile } from '@franzenzenhofer/asanakit-engine';

/** What can be drawn: an asana, whole or as a variation of another one, or a sheet. A collection holds these, and a link carries one. */
export type DrawnDocument = DocumentOf<'pose' | 'sheet'>;

export type DrawnKind = DrawnDocument['kind'];

/** What a teacher can keep. */
export type KeptDocument = DrawnDocument | DocumentOf<'collection'>;

export type DocumentKind = KeptDocument['kind'];

/** Why a text is nothing a teacher can keep, as data for the screen that says it. */
export interface DocumentFault {
  readonly code: 'format';
  readonly problems: readonly Problem[];
}

type Reading<Document> = { readonly document: Document } | { readonly fault: DocumentFault };

export type DocumentReading = Reading<KeptDocument>;

const read = <Kind extends DocumentKind>(text: string, wanted: readonly Kind[]): Reading<DocumentOf<Kind>> => {
  try {
    return { document: parseDocument(text, 'document', wanted) };
  } catch (error) {
    if (error instanceof FormatError) return { fault: { code: 'format', problems: error.problems } };
    throw error;
  }
};

/** About twice the texts of 150 asanas and 50 sheets that each carry 12 of them. */
const ROOM = 2_000_000;

const readings = createCache<DocumentReading>(ROOM, (_reading, text) => text.length);

/**
 * What a text says. The same text is read once: reading takes most of the time of a list, and after a change all texts but
 * one are the same. So nobody may change what this gives.
 */
export const readDocument = (text: string): DocumentReading => readings.get(text, () => read(text, ['pose', 'sheet', 'collection']));

/** The same where a collection has no place, such as in a link. */
export const readDrawn = (text: string): Reading<DrawnDocument> => read(text, ['pose', 'sheet']);

/** For a text that was checked before, by the store or by the library. Any other one is a mistake of the program. */
export const checkedDocument = (text: string): KeptDocument => {
  const reading = readDocument(text);
  if ('document' in reading) return reading.document;
  throw new Error(`nobody can read this text: ${reading.fault.problems.map(({ message }) => message).join('; ')}`);
};

/** The same for an asana or a sheet. */
export const checkedDrawn = (text: string): DrawnDocument => {
  const document = checkedDocument(text);
  if (document.kind === 'collection') throw new Error(`the collection "${document.id}" cannot be drawn`);
  return document;
};

/** The same for a collection. */
export const checkedCollection = (text: string): DocumentOf<'collection'> => {
  const document = checkedDocument(text);
  if (document.kind !== 'collection') throw new Error(`"${document.id}" is no collection`);
  return document;
};

/** The id of the asana that a variation says only the difference from. */
export const baseIdOf = (written: AnyPose): string | undefined => (isVariation(written) ? written.extends.id : undefined);

/**
 * Where a record keeps the asanas that the document says only the difference from: `base` for a variation, `bases` for a
 * sheet with variations in it. Nothing for a document that needs none.
 */
export const baseField = (document: KeptDocument): 'base' | 'bases' | undefined => {
  if (document.kind === 'pose') return isVariation(document) ? 'base' : undefined;
  if (document.kind === 'collection') return undefined;
  return document.poses.some((entry) => !isPin(entry) && isVariation(entry)) ? 'bases' : undefined;
};
