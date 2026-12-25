import type { z } from 'zod';
import { HASH_PATTERN } from './hash.js';
import type { Allowed } from './problem.js';
import { bare, defOf } from './schema-walk.js';

/** The schema library gives every whole number the limits of what a computer can count to. Nobody has to read them. */
const isLimit = (value: number | null): value is number => value !== null && Math.abs(value) < Number.MAX_SAFE_INTEGER;

const numberOf = ({ minValue, maxValue, isInt }: z.ZodNumber): Allowed => ({
  what: 'number',
  whole: isInt,
  ...(isLimit(minValue) ? { min: minValue } : {}),
  ...(isLimit(maxValue) ? { max: maxValue } : {}),
});

const hasPattern = (schema: z.ZodString, pattern: RegExp): boolean =>
  schema.def.checks?.some(({ _zod: { def } }) => 'pattern' in def && def.pattern === pattern) === true;

const textOf = (schema: z.ZodString): Allowed => {
  if (schema.format === 'date') return { what: 'date' };
  // Hashes and ids are the only texts of the format with a pattern of our own.
  if (schema.format === 'regex') return { what: hasPattern(schema, HASH_PATTERN) ? 'hash' : 'id' };
  return { what: 'text', mayBeEmpty: (schema.minLength ?? 0) === 0 };
};

/** The types of the maps a choice is made of, when that is what tells them apart. */
const typesOf = (options: readonly z.core.$ZodType[]): readonly string[] => options.flatMap((option) => {
  const def = defOf(option);
  const type = def.type === 'object' ? def.shape['type'] : undefined;
  return [...type?._zod.values ?? []].map(String);
});

const choiceOf = (options: readonly z.core.$ZodType[]): Allowed => {
  const types = typesOf(options);
  return types.length > 0 ? { what: 'typed-map', types } : { what: 'either', options: options.map(allowedBy) };
};

/** Every tuple of the format is a point or a pair of landmarks. */
const tupleOf = (items: readonly z.core.$ZodType[]): Allowed => {
  const [first] = items.map(allowedBy);
  return first === undefined || first.what === 'number' ? { what: 'numbers', count: items.length } : { what: 'list', of: first, count: items.length };
};

/** What a schema allows, as data. The schema is the only source, so a new field needs no change here. */
export const allowedBy = (schema: z.core.$ZodType): Allowed => {
  const def = defOf(bare(schema));
  switch (def.type) {
    case 'number': return numberOf(bare(schema) as z.ZodNumber);
    case 'string': return textOf(bare(schema) as z.ZodString);
    case 'boolean': return { what: 'true-or-false' };
    case 'enum': return { what: 'words', words: Object.values(def.entries).map(String) };
    case 'literal': return { what: 'words', words: def.values.map(String) };
    case 'array': return { what: 'list', of: allowedBy(def.element) };
    case 'tuple': return tupleOf(def.items);
    case 'object': return { what: 'map', keys: Object.keys(def.shape) };
    case 'union': return choiceOf(def.options);
    default: throw new Error(`no words for what a schema of type "${def.type}" allows`);
  }
};
