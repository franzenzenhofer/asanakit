import { SCHEMAS, type AnyDocumentInput } from './document-kinds.js';
import type { PoseSpecInput } from './schema.js';
import type { SheetSpecInput } from './sheet.js';
import { isVariation, variationSchema, type VariationSpec } from './variation.js';
import { writtenForm } from './written-form.js';
import { yamlText } from './yaml-text.js';

/*
 * The one text of a document, for files, drafts and links. Key order and defaults come
 * from the schema (written-form.ts), the look of the YAML from yaml-text.ts. Reading the
 * text gives a document that means the same, and writing that one gives the same text.
 *
 * Numbers have at most six decimals, no trailing zeros, no exponent and no negative zero.
 *
 * Nothing is checked beyond the shape: an editor also stores a pose that is not finished.
 */

/** A document of any kind. A variation stays one: its text says what it says, and nothing of its base. */
export const serializeDocument = (document: AnyDocumentInput): string =>
  yamlText(writtenForm(isVariation(document) ? variationSchema : SCHEMAS[document.kind], document));

export const serializePose = (pose: PoseSpecInput | VariationSpec): string => serializeDocument(pose);

export const serializeSheet = (sheet: SheetSpecInput): string => serializeDocument(sheet);
