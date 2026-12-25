import { backupSchema, collectionSchema, type BackupSpecInput, type CollectionSpecInput } from './collection.js';
import { poseSchema, type PoseSpecInput } from './schema.js';
import { sheetSchema, type SheetSpecInput } from './sheet.js';
import type { VariationSpec } from './variation.js';

/** The schema of each kind of document. A pose that is a variation has one of its own, `variationSchema`. */
export const SCHEMAS = { pose: poseSchema, sheet: sheetSchema, collection: collectionSchema, backup: backupSchema };

export type DocumentKind = keyof typeof SCHEMAS;

/** What a document can be. */
export const DOCUMENT_KINDS = Object.keys(SCHEMAS) as readonly DocumentKind[];

/** A document of any kind as its author would write it: what has a default may be missing. */
export type AnyDocumentInput = PoseSpecInput | VariationSpec | SheetSpecInput | CollectionSpecInput | BackupSpecInput;
