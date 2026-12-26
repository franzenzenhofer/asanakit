import { z } from 'zod';
import { hashSchema } from './hash.js';
import { idSchema } from './id.js';
import { strictMap } from './strict.js';
import { filledTextSchema, textSchema } from './text.js';

/** One document of an origin trail. It holds enough to give credit when that document can no longer be found. */
const originSchema = strictMap({
  id: idSchema,
  name: filledTextSchema.describe('Its name when the copy was made.'),
  hash: hashSchema.describe('Its exact content when the copy was made.'),
  by: textSchema.optional().describe('Who made it.'),
}).meta({ id: 'origin', description: 'A document this one was made from. An entry is never changed later.' });

export type Origin = z.output<typeof originSchema>;

export const derivedFromSchema = z.array(originSchema).default([]).describe('What it was made from, the nearest parent first.');
