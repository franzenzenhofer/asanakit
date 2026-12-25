import { z } from 'zod';
import { poseSchema, sequenceSchema } from './schema.js';
import { strictJsonSchema } from './strict.js';
import { variationSchema } from './variation.js';
import { FORMAT_VERSION } from './version.js';

/** A file of the kind `pose` holds a whole pose or a variation. */
const FILES = { pose: z.union([poseSchema, variationSchema]), sequence: sequenceSchema };

/** The JSON Schema of a kind of document, for editors and for programs that write files. */
export const jsonSchema = (kind: 'pose' | 'sequence'): Record<string, unknown> => ({
  $schema: 'https://json-schema.org/draft/2020-12/schema',
  $id: `https://asanakit.dev/schema/${kind}-v${FORMAT_VERSION}.json`,
  title: `asanakit ${kind}`,
  ...strictJsonSchema(FILES[kind]),
});
