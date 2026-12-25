import { poseSchema, sequenceSchema, type PoseSpecInput, type SequenceSpecInput } from './schema.js';
import { sheetSchema, type SheetSpecInput } from './sheet.js';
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

export const serializePose = (pose: PoseSpecInput): string => yamlText(writtenForm(poseSchema, pose));

export const serializeSequence = (sequence: SequenceSpecInput): string => yamlText(writtenForm(sequenceSchema, sequence));

export const serializeSheet = (sheet: SheetSpecInput): string => yamlText(writtenForm(sheetSchema, sheet));
