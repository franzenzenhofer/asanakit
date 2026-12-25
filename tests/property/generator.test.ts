import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { poses, schemaOf, sheets, variations } from './documents.js';
import { follow, valueOf, type Schema } from './from-schema.js';
import { seed } from './law.js';
import { fileNumbers } from './values.js';

/*
 * The laws are worth as much as the documents they are tried on. So these have to reach every field and every word of the
 * schemas. That every one of them keeps the rules of the format is a part of the laws that write and read.
 */

/** Enough for the rarest field. They are only made here, never written or solved. */
const SAMPLES = 600;

const isMap = (value: unknown): value is Readonly<Record<string, unknown>> => typeof value === 'object' && value !== null && !Array.isArray(value);

/** The word of a list, wherever it stands: 22 landmarks at every place that takes one would need too many documents. */
const wordName = (word: unknown): string => `the word ${String(word)}`;

/** What a schema can say below a place, by name. A definition used in many places, such as the value of a joint, is one place. */
const namesIn = (root: Schema, place: Schema, path: string): string[] => {
  const schema = follow(root, place);
  const here = place.$ref ?? path;
  const inside = [...schema.anyOf ?? [], ...schema.oneOf ?? []].flatMap((option) => namesIn(root, option, here));
  const items = [...schema.prefixItems ?? [], ...(schema.items === undefined || schema.items === false ? [] : [schema.items])];
  return [
    ...inside,
    ...(schema.enum ?? []).map(wordName),
    ...items.flatMap((item) => namesIn(root, item, `${here}[]`)),
    ...Object.entries(schema.properties ?? {}).flatMap(([key, field]) => [`${here}.${key}`, ...namesIn(root, field, `${here}.${key}`)]),
  ];
};

const fits = ({ const: only, properties = {}, required = [], type }: Schema, value: unknown): boolean => {
  if (!isMap(value)) return only === undefined || only === value;
  return type === 'object' && required.every((key) => key in value)
    && Object.keys(value).every((key) => key.startsWith('x-') || (key in properties && ('const' in (properties[key] as Schema) ? fits(properties[key] as Schema, value[key]) : true)));
};

/** The same names, for what a document really says. */
const namesSaid = (root: Schema, place: Schema, path: string, value: unknown): string[] => {
  const schema = follow(root, place);
  const here = place.$ref ?? path;
  const options = [...schema.anyOf ?? [], ...schema.oneOf ?? []].filter((option) => fits(follow(root, option), value));
  const inside = options.flatMap((option) => namesSaid(root, option, here, value));
  if (Array.isArray(value)) {
    return [...inside, ...value.flatMap((item, index) => {
      const itemSchema = schema.prefixItems?.[index] ?? schema.items;
      return itemSchema === undefined || itemSchema === false ? [] : namesSaid(root, itemSchema, `${here}[]`, item);
    })];
  }
  if (!isMap(value)) return schema.enum?.includes(value) === true ? [wordName(value)] : inside;
  return [...inside, ...Object.entries(schema.properties ?? {}).filter(([key]) => value[key] !== undefined)
    .flatMap(([key, field]) => [`${here}.${key}`, ...namesSaid(root, field, `${here}.${key}`, value[key])])];
};

describe('the generated documents', () => {
  it.each([['pose', fc.oneof(poses, variations)], ['sheet', sheets]] as const)('of the kind %s have every field and every word of the schema', async (kind, documents) => {
    const root = schemaOf(kind);
    const said = new Set((await fc.sample(documents as fc.Arbitrary<unknown>, { seed, numRuns: SAMPLES })).flatMap((document) => namesSaid(root, root, '', document)));
    const names = [...new Set(namesIn(root, root, ''))];
    expect(names.length).toBeGreaterThan(100);
    expect(names.filter((name) => !said.has(name))).toEqual([]);
  });
});

it('a limit in the schema that the generator does not know is an error', () => {
  const root = { type: 'object', properties: { list: { type: 'array', items: { type: 'string' }, uniqueItems: true } } } as Schema;
  expect(() => valueOf({ root, numbers: fileNumbers }, root)).toThrow('"uniqueItems"');
});
