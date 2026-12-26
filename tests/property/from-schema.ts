import * as fc from 'fast-check';
import { mended } from './rules.js';
import { days, foreignKeys, texts, type Numbers } from './values.js';

/*
 * Makes documents out of the published JSON Schema of the format, so there is no second list of its fields: a new field
 * or a new word is generated as soon as the schema has it. A sort of limit that is not known here is an error.
 */

/** The part of JSON Schema that the schemas of the format use. */
export interface Schema {
  readonly $ref?: string;
  readonly $defs?: Readonly<Record<string, Schema>>;
  readonly type?: string | readonly string[];
  readonly const?: unknown;
  readonly enum?: readonly unknown[];
  readonly anyOf?: readonly Schema[];
  readonly oneOf?: readonly Schema[];
  readonly properties?: Readonly<Record<string, Schema>>;
  readonly required?: readonly string[];
  readonly items?: Schema | false;
  readonly prefixItems?: readonly Schema[];
  readonly pattern?: string;
  readonly format?: string;
  readonly minLength?: number;
  readonly minimum?: number;
  readonly maximum?: number;
  readonly default?: unknown;
}

const LIMITS_AND_TYPES = [
  '$ref', 'type', 'const', 'enum', 'anyOf', 'oneOf', 'properties', 'required', 'items', 'prefixItems', 'pattern', 'format', 'minLength',
  'minimum', 'maximum', 'default',
];

/**
 * The length of a point is said by `prefixItems`, and what other keys a map may have is the same for every map. The rules between
 * two fields, in `allOf` and `uniqueItems`, are kept by `rules.ts`.
 */
const SAID_ELSEWHERE = [
  'allOf', 'uniqueItems',
  '$schema', '$id', '$defs', 'title', 'description', 'id', 'minItems', 'maxItems', 'additionalProperties', 'patternProperties',
];

const KNOWN: ReadonlySet<string> = new Set([...LIMITS_AND_TYPES, ...SAID_ELSEWHERE]);

/** How long a list gets. Three entries have a first, a middle and a last one. */
const LIST = { maxLength: 3 } as const;

export interface Source {
  /** The document with the definitions that a `$ref` names. */
  readonly root: Schema;
  readonly numbers: Numbers;
}

export const follow = (root: Schema, schema: Schema): Schema => {
  if (schema.$ref === undefined) return schema;
  const found = root.$defs?.[schema.$ref.replace('#/$defs/', '')];
  if (found === undefined) throw new Error(`the schema has no ${schema.$ref}`);
  return found;
};

/** A pattern that lets this pass is about single characters and not about the form of a word. */
const SENTENCE = 'Any words, of any length.\n';

/** Any text, without the characters that this pattern forbids. */
const allowedTexts = (pattern: RegExp): fc.Arbitrary<string> =>
  texts.map((text) => [...text].filter((character) => pattern.test(character)).join(''));

const textOf = ({ pattern, format, minLength = 0 }: Schema): fc.Arbitrary<string> => {
  if (format === 'date') return days;
  if (format !== undefined) throw new Error(`nothing here makes a text of the format "${format}"`);
  const form = new RegExp(pattern ?? '');
  if (!form.test(SENTENCE)) return fc.stringMatching(form, { size: 'small' });
  const allowed = allowedTexts(form);
  return minLength === 0 ? allowed : allowed.filter(({ length }) => length >= minLength);
};

const mapOf = (source: Source, { properties = {}, required = [] }: Schema): fc.Arbitrary<unknown> => {
  const fields = Object.fromEntries(Object.entries(properties).map(([key, field]) => [key, valueOf(source, field)]));
  return fc.tuple(mended(fields, required), foreignKeys).map(([map, foreign]) => ({ ...map, ...foreign }));
};

const listOf = (source: Source, { items, prefixItems }: Schema): fc.Arbitrary<unknown> => {
  if (prefixItems !== undefined) return fc.tuple(...prefixItems.map((item) => valueOf(source, item)));
  if (items === undefined || items === false) throw new Error('a list of the schema does not say what is in it');
  return fc.array(valueOf(source, items), LIST);
};

const ofType = (source: Source, type: string, schema: Schema): fc.Arbitrary<unknown> => {
  const { minimum: min = -Infinity, maximum: max = Infinity } = schema;
  switch (type) {
    case 'null': return fc.constant(null);
    case 'boolean': return fc.boolean();
    case 'string': return textOf(schema);
    case 'integer': return fc.oneof(fc.integer({ min, max: Math.min(max, 12) }), fc.integer({ min, max }));
    case 'number': return source.numbers({ min, max });
    case 'array': return listOf(source, schema);
    case 'object': return mapOf(source, schema);
    default: throw new Error(`nothing here makes a value of the type "${type}"`);
  }
};

const anyValueOf = (source: Source, schema: Schema): fc.Arbitrary<unknown> => {
  const options = schema.anyOf ?? schema.oneOf;
  if (options !== undefined) return fc.oneof(...options.map((option) => valueOf(source, option)));
  if ('const' in schema) return fc.constant(schema.const);
  if (schema.enum !== undefined) return fc.constantFrom(...schema.enum);
  const types = [schema.type ?? []].flat();
  if (types.length === 0) throw new Error('a place of the schema says nothing about its value');
  return fc.oneof(...types.map((type) => ofType(source, type, schema)));
};

/** Any value a place of the schema allows. A default comes up more often than by chance, because writing leaves it out. */
export const valueOf = (source: Source, place: Schema): fc.Arbitrary<unknown> => {
  const schema = follow(source.root, place);
  const unknown = Object.keys(schema).find((key) => !KNOWN.has(key));
  if (unknown !== undefined) throw new Error(`the schema says "${unknown}", and nothing here knows what that allows`);
  const value = anyValueOf(source, schema);
  return 'default' in schema ? fc.oneof({ weight: 5, arbitrary: value }, { weight: 1, arbitrary: fc.constant(schema.default) }) : value;
};
