import { FormatError, isPin, isVariation, parseDocument, type ContentHash, type DocumentOf, type Problem } from '@franzenzenhofer/asanakit-engine';

export type { ContentHash };

/** What a teacher can keep: an asana, whole or as a variation of another one, or a sheet. */
export type KeptDocument = DocumentOf<'pose' | 'sheet'>;

export type DocumentKind = KeptDocument['kind'];

/** Why a text is nothing a teacher can keep, as data for the screen that says it. */
export interface DocumentFault {
  readonly code: 'format';
  readonly problems: readonly Problem[];
}

export type DocumentReading = { readonly document: KeptDocument } | { readonly fault: DocumentFault };

export const readDocument = (text: string): DocumentReading => {
  try {
    return { document: parseDocument(text, 'document', ['pose', 'sheet']) };
  } catch (error) {
    if (error instanceof FormatError) return { fault: { code: 'format', problems: error.problems } };
    throw error;
  }
};

/**
 * Where a record keeps the asanas that the document says only the difference from: `base` for a variation, `bases` for a
 * sheet with variations in it. Nothing for a document that needs none.
 */
export const baseField = (document: KeptDocument): 'base' | 'bases' | undefined => {
  if (document.kind === 'pose') return isVariation(document) ? 'base' : undefined;
  return document.poses.some((entry) => !isPin(entry) && isVariation(entry)) ? 'bases' : undefined;
};
