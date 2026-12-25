import { z } from 'zod';
import { SCHEMAS, type DocumentKind } from './document-kinds.js';
import { strictJsonSchema } from './strict.js';
import { variationSchema } from './variation.js';
import { FORMAT_VERSION } from './version.js';

/** A file of the kind `pose` holds a whole pose or a variation. */
const FILES = { ...SCHEMAS, pose: z.union([SCHEMAS.pose, variationSchema]) };

/** Where the schemas are served. A published file never changes: a new format version is a new file. */
const SCHEMA_ADDRESS = 'https://asanakit.franzai.com/schema/';

/** The JSON Schema of a kind of document, for editors and for programs that write files. */
export const jsonSchema = (kind: DocumentKind): Record<string, unknown> => ({
  $schema: 'https://json-schema.org/draft/2020-12/schema',
  $id: `${SCHEMA_ADDRESS}${kind}-v${FORMAT_VERSION}.json`,
  title: `asanakit ${kind}`,
  ...strictJsonSchema(FILES[kind]),
});
