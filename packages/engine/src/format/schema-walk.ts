import type { z } from 'zod';
import { isMap } from './extensions.js';
import type { Path } from './problem.js';

/*
 * Ways through a schema. A schema of the format is made of maps, lists, points, choices and
 * single values; `optional`, `nullable`, `default` and `prefault` are wrappers around one of them.
 */

export const defOf = (schema: z.core.$ZodType): z.core.$ZodTypes['_zod']['def'] => (schema as z.core.$ZodTypes)._zod.def;

/** The schema without its wrappers. */
export const bare = (schema: z.core.$ZodType): z.core.$ZodType => {
  const def = defOf(schema);
  switch (def.type) {
    case 'optional':
    case 'nullable':
    case 'default':
    case 'prefault': return bare(def.innerType);
    default: return schema;
  }
};

/** Whether the author of this value had this option of a choice in mind. The value itself may still be wrong. */
export const isMeant = (option: z.core.$ZodType, value: unknown): boolean => {
  const def = defOf(option);
  switch (def.type) {
    case 'enum': return typeof value === 'string';
    case 'object': return isMap(value) && Object.entries(def.shape)
      .every(([key, field]) => defOf(field).type !== 'literal' || field._zod.values?.has(value[key] as string) === true);
    default: return typeof value === def.type;
  }
};

const knownKeys = (option: z.core.$ZodType, value: unknown): number => {
  const def = defOf(option);
  return def.type === 'object' && isMap(value) ? Object.keys(value).filter((key) => Object.hasOwn(def.shape, key)).length : 0;
};

/**
 * The option of a choice that the author of this value had in mind. Of several maps it is the one that knows most of the
 * keys, and of equal ones the first: `{ id, hash }` is a pin, and `{ id, name, tgas }` is a pose with a slip in it.
 */
export const meantOption = (options: readonly z.core.$ZodType[], value: unknown): z.core.$ZodType | undefined => {
  const meant = options.filter((option) => isMeant(option, value));
  const most = Math.max(...meant.map((option) => knownKeys(option, value)));
  return meant.find((option) => knownKeys(option, value) === most);
};

/** The value at a path; undefined when the way ends before. */
export const valueAt = (document: unknown, path: Path): unknown =>
  path.reduce<unknown>((value, key) => (typeof value === 'object' && value !== null ? (value as Record<string, unknown>)[key] : undefined), document);

const stepInto = (schema: z.core.$ZodType, key: string | number, value: unknown): z.core.$ZodType | undefined => {
  const def = defOf(bare(schema));
  switch (def.type) {
    case 'object': return def.shape[key];
    case 'array': return def.element;
    case 'tuple': return def.items[Number(key)];
    case 'union': {
      const meant = meantOption(def.options, value);
      return meant === undefined ? undefined : stepInto(meant, key, value);
    }
    default: return undefined;
  }
};

/** The schema a place of a document has, whatever stands there. */
const declaredAt = (root: z.core.$ZodType, document: unknown, path: Path): z.core.$ZodType => {
  const found = path.reduce<z.core.$ZodType>((schema, key, index) => {
    const next = stepInto(schema, key, valueAt(document, path.slice(0, index)));
    if (next === undefined) throw new Error(`the schema has no place ${path.join('.')}`);
    return next;
  }, root);
  return bare(found);
};

/** The options of the choice at a place, or none when there is nothing to choose. */
export const optionsAt = (root: z.core.$ZodType, document: unknown, path: Path): readonly z.core.$ZodType[] => {
  const def = defOf(declaredAt(root, document, path));
  return def.type === 'union' ? def.options : [];
};

/** The schema that is responsible for the value at a place: of a choice the option its author had in mind, if there is one. */
export const schemaAt = (root: z.core.$ZodType, document: unknown, path: Path): z.core.$ZodType => {
  const value = valueAt(document, path);
  return meantOption(optionsAt(root, document, path), value) ?? declaredAt(root, document, path);
};

/** Every map below this one that has the key and can be there only once: not one in a list or in a choice. */
const mapsWithKey = (schema: z.core.$ZodType, key: string, path: Path): Path[] => {
  const def = defOf(bare(schema));
  if (def.type !== 'object') return [];
  if (Object.hasOwn(def.shape, key)) return [path];
  return Object.entries(def.shape).flatMap(([name, field]) => mapsWithKey(field, key, [...path, name]));
};

/** With more homes than this a key has none: `twist` could be meant for any of 21 bones. */
const MOST_HOMES = 2;

/** The maps where a key that is wrong at `path` would be right: further in, or else in the nearest map around it. */
export const homesOf = (root: z.core.$ZodType, document: unknown, path: Path, key: string): readonly Path[] => {
  for (let depth = path.length; depth >= 0; depth -= 1) {
    const around = path.slice(0, depth);
    const homes = mapsWithKey(schemaAt(root, document, around), key, around);
    if (homes.length > 0) return homes.length > MOST_HOMES ? [] : homes;
  }
  return [];
};
