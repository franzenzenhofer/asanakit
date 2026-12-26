import { z } from 'zod';
import { dateSchema } from './date.js';
import { hashSchema } from './hash.js';
import { idSchema } from './id.js';
import { derivedFromSchema } from './origin.js';
import { heading } from './schema.js';
import { contradiction, strictMap } from './strict.js';
import { filledTextSchema, textSchema } from './text.js';

/*
 * The two documents that list others: a collection, and the header of a backup. In a file with several documents the list
 * says what belongs to somebody; every other document of the file only came along (bundle.ts).
 */

interface Listed {
  readonly kind: string;
  readonly id: string;
}

const checkItems = (items: readonly Listed[], ctx: z.core.$RefinementCtx): void => {
  const known = new Set<string>();
  for (const [index, { kind, id }] of items.entries()) {
    const key = `${kind} ${id}`;
    if (known.has(key)) ctx.addIssue(contradiction({ code: 'item-twice', kind, id }, [index, 'id']));
    known.add(key);
  }
};

const collectionItemSchema = strictMap({
  kind: z.enum(['pose', 'sheet']),
  id: idSchema,
  hash: hashSchema.optional().describe('The exact content. Without it, the item as it is now.'),
});

export const collectionSchema = strictMap({
  ...heading('collection'),
  id: idSchema,
  name: filledTextSchema,
  description: textSchema.optional(),
  items: z.array(collectionItemSchema).superRefine(checkItems).default([]).describe('What belongs to it, in order.'),
  derivedFrom: derivedFromSchema,
  updated: dateSchema.optional().describe('Date of the last change.'),
  by: textSchema.optional().describe('Who made it.'),
});

const backupItemSchema = strictMap({
  kind: z.enum(['pose', 'sheet', 'collection']),
  id: idSchema,
  hash: hashSchema.describe('Its exact content in this file.'),
  earlier: z.array(hashSchema).default([]).describe('The hashes it had before, oldest first.'),
});

export const backupSchema = strictMap({
  ...heading('backup'),
  date: dateSchema.describe('When it was made.'),
  items: z.array(backupItemSchema).superRefine(checkItems).describe('Everything that was backed up. Each must be in the file.'),
});

export type CollectionSpec = z.output<typeof collectionSchema>;
export type CollectionSpecInput = z.input<typeof collectionSchema>;
export type BackupSpec = z.output<typeof backupSchema>;
export type BackupSpecInput = z.input<typeof backupSchema>;
