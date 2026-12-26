/**
 * Writes the JSON Schema of every kind of document into the public folder of the Studio, from where
 * each is served at the address that is its `$id`.
 *
 *   npm run schema:update     after every change of the format
 *
 * A published schema must not change any more: docs/spec/PROMISE.md. A test compares, and `published-schemas.ts` has the list.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DOCUMENT_KINDS, jsonSchema } from '@franzenzenhofer/asanakit-engine';
import { SCHEMA_PATH } from './published-schemas.js';

export const SCHEMA_FOLDER = fileURLToPath(new URL(`../${SCHEMA_PATH}/`, import.meta.url));

export interface SchemaFile {
  readonly name: string;
  readonly address: string;
  readonly text: string;
}

export const schemaFiles = (): readonly SchemaFile[] => DOCUMENT_KINDS.map((kind) => {
  const schema = jsonSchema(kind);
  const address = String(schema['$id']);
  return { name: basename(address), address, text: `${JSON.stringify(schema, null, 2)}\n` };
});

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  mkdirSync(SCHEMA_FOLDER, { recursive: true });
  for (const { name, text } of schemaFiles()) writeFileSync(join(SCHEMA_FOLDER, name), text);
}
