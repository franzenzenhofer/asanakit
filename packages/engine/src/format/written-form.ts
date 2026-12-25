import type { z } from 'zod';
import { isExtension, isMap, isPlainData } from './extensions.js';
import { roundedForFile } from './numbers.js';
import { NO_SUCH_KEY } from './strict.js';

/** Plain data in the one form a document is written in. */
export type Written = string | number | boolean | null | readonly Written[] | { readonly [key: string]: Written };

type Fields = Readonly<Record<string, unknown>>;
type FieldSchemas = Readonly<Record<string, z.core.$ZodType>>;

const SCALARS: ReadonlySet<string> = new Set(['string', 'number', 'boolean', 'enum', 'literal']);

/** JSON has no word for `undefined` and calls NaN `null`. */
const show = (value: unknown): string =>
  value === undefined || typeof value === 'number' ? String(value) : JSON.stringify(value);

const cannotWrite = (value: unknown, path: string): Error => new Error(`${path}: cannot write ${show(value)}`);

const inside = (path: string, key: string | number): string => (path === '' ? String(key) : `${path}.${key}`);

const defOf = (schema: z.core.$ZodType): z.core.$ZodTypes['_zod']['def'] => (schema as z.core.$ZodTypes)._zod.def;

const writtenNumber = (value: number, path: string): number => {
  if (!Number.isFinite(value)) throw cannotWrite(value, path);
  return roundedForFile(value);
};

const writtenScalar = (value: unknown, path: string): Written => {
  if (typeof value === 'number') return writtenNumber(value, path);
  if (typeof value === 'string' || typeof value === 'boolean') return value;
  throw cannotWrite(value, path);
};

const writtenList = (value: unknown, path: string, schemaAt: (index: number) => z.core.$ZodType | undefined): Written => {
  if (!Array.isArray(value)) throw cannotWrite(value, path);
  return value.map((item: unknown, index) => {
    const schema = schemaAt(index);
    if (schema === undefined) throw cannotWrite(item, inside(path, index));
    return writtenForm(schema, item, inside(path, index));
  });
};

const isDefault = (schema: z.core.$ZodType, written: Written, path: string): boolean => {
  const def = defOf(schema);
  if (def.type !== 'default' && def.type !== 'prefault') return false;
  return JSON.stringify(writtenForm(def.innerType, def.defaultValue, path)) === JSON.stringify(written);
};

/** The `x-` entries, sorted. Their values are not ours, so not a digit of them changes. */
const writtenExtensions = (fields: Fields, path: string): [string, Written][] =>
  Object.keys(fields).filter(isExtension).sort().map((key) => {
    if (!isPlainData(fields[key])) throw cannotWrite(fields[key], inside(path, key));
    return [key, fields[key] as Written];
  });

/**
 * The keys in the order of the schema, bones as the rig lists them, without those that say
 * nothing the reader would not fill in. The keys of other programs come last.
 */
const writtenObject = (shape: FieldSchemas, value: unknown, path: string): Written => {
  if (!isMap(value)) throw cannotWrite(value, path);
  const unknown = Object.keys(value).find((key) => !Object.hasOwn(shape, key) && !isExtension(key));
  if (unknown !== undefined) throw new Error(`${inside(path, unknown)}: ${NO_SUCH_KEY}`);
  const own = Object.entries(shape).flatMap(([key, schema]): [string, Written][] => {
    const mayBeMissing = schema._zod.optin !== undefined;
    if (value[key] === undefined && mayBeMissing) return [];
    const written = writtenForm(schema, value[key], inside(path, key));
    return isDefault(schema, written, inside(path, key)) ? [] : [[key, written]];
  });
  return Object.fromEntries([...own, ...writtenExtensions(value, path)]);
};

/**
 * Whether a value has the shape of a schema. It is not a check of the value: an editor
 * also stores a pose that is not finished, with a name still empty.
 */
const fits = (schema: z.core.$ZodType, value: unknown): boolean => {
  const { values } = schema._zod;
  if (values !== undefined) return values.has(value as z.core.util.Primitive);
  const def = defOf(schema);
  if (def.type === 'tuple' || def.type === 'array') return Array.isArray(value);
  if (def.type !== 'object') return typeof value === def.type;
  return isMap(value) && Object.entries(def.shape)
    .every(([key, field]) => defOf(field).type !== 'literal' || fits(field, value[key]));
};

const writtenUnion = (options: readonly z.core.$ZodType[], value: unknown, path: string): Written => {
  const option = options.find((candidate) => fits(candidate, value));
  if (option === undefined) throw cannotWrite(value, path);
  return writtenForm(option, value, path);
};

/**
 * A document as it is written: keys in the order of the schema, no value that the schema
 * fills in by itself, numbers rounded. The schema is the only source of all three, so a
 * new field needs no change here. What the schema does not know is an error, because
 * leaving it out would lose somebody's work in silence.
 */
export const writtenForm = (schema: z.core.$ZodType, value: unknown, path = ''): Written => {
  const def = defOf(schema);
  switch (def.type) {
    case 'object': return writtenObject(def.shape, value, path);
    case 'array': return writtenList(value, path, () => def.element);
    case 'tuple': return writtenList(value, path, (index) => def.items[index]);
    case 'optional':
    case 'default':
    case 'prefault': return writtenForm(def.innerType, value, path);
    case 'union': return writtenUnion(def.options, value, path);
    default:
      if (!SCALARS.has(def.type)) throw new Error(`${path}: no rule for writing a schema of type "${def.type}"`);
      return writtenScalar(value, path);
  }
};
