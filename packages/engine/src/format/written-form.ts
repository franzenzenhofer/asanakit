import type { z } from 'zod';

/** Plain data in the one form a document is written in. */
export type Written = string | number | boolean | readonly Written[] | { readonly [key: string]: Written };

type Fields = Readonly<Record<string, unknown>>;
type FieldSchemas = Readonly<Record<string, z.core.$ZodType>>;

const SCALARS: ReadonlySet<string> = new Set(['string', 'number', 'boolean', 'enum', 'literal']);

/** A millionth of a degree or of the body's height: a thousand times finer than anything visible. */
const DECIMALS = 6;

/** JSON has no word for `undefined` and calls NaN `null`. */
const show = (value: unknown): string =>
  value === undefined || typeof value === 'number' ? String(value) : JSON.stringify(value);

const cannotWrite = (value: unknown, path: string): Error => new Error(`${path}: cannot write ${show(value)}`);

const inside = (path: string, key: string | number): string => (path === '' ? String(key) : `${path}.${key}`);

const defOf = (schema: z.core.$ZodType): z.core.$ZodTypes['_zod']['def'] => (schema as z.core.$ZodTypes)._zod.def;

const isFields = (value: unknown): value is Fields =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** Rounded to six decimals. Adding zero turns a negative zero into zero. */
const writtenNumber = (value: number, path: string): number => {
  if (!Number.isFinite(value)) throw cannotWrite(value, path);
  return Number(value.toFixed(DECIMALS)) + 0;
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

/** The value as a map that has no other keys than the known ones. */
const checkedFields = (value: unknown, known: readonly string[], path: string): Fields => {
  if (!isFields(value)) throw cannotWrite(value, path);
  const unknown = Object.keys(value).find((key) => !known.includes(key));
  if (unknown !== undefined) throw new Error(`${inside(path, unknown)}: the format has no such key`);
  return value;
};

/** The keys in the order of the schema, without those that say nothing the reader would not fill in. */
const writtenObject = (shape: FieldSchemas, value: unknown, path: string): Written => {
  const fields = checkedFields(value, Object.keys(shape), path);
  return Object.fromEntries(Object.entries(shape).flatMap(([key, schema]) => {
    const mayBeMissing = schema._zod.optin !== undefined;
    if (fields[key] === undefined && mayBeMissing) return [];
    const written = writtenForm(schema, fields[key], inside(path, key));
    return isDefault(schema, written, inside(path, key)) ? [] : [[key, written] as const];
  }));
};

/** The entries in the order of the list of allowed keys: bones as the rig lists them. */
const writtenRecord = (def: z.core.$ZodRecordDef, value: unknown, path: string): Written => {
  const known = [...(def.keyType._zod.values ?? [])].map(String);
  const fields = checkedFields(value, known, path);
  return Object.fromEntries(known
    .filter((key) => fields[key] !== undefined)
    .map((key) => [key, writtenForm(def.valueType, fields[key], inside(path, key))]));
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
  return isFields(value) && Object.entries(def.shape)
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
    case 'record': return writtenRecord(def, value, path);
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
