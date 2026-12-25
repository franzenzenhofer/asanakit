/*
 * Keys that start with `x-` belong to other programs. They may stand in every map of a
 * document. We never look at them, and we keep them with their value unchanged.
 */

const PREFIX = 'x-';

/** The same rule in the words of JSON Schema. */
export const EXTENSION_PATTERN = `^${PREFIX}`;

export const isExtension = (key: string): boolean => key.startsWith(PREFIX);

/** A map as YAML and JSON know it, which is neither a list nor null. */
export const isMap = (value: unknown): value is Readonly<Record<string, unknown>> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** What a file can hold. JSON has no word for a number that is not finite, so no file of ours has one. */
export const isPlainData = (value: unknown): boolean => {
  if (typeof value === 'number') return Number.isFinite(value);
  if (typeof value === 'object' && value !== null) return Object.values(value).every(isPlainData);
  return value === null || typeof value === 'string' || typeof value === 'boolean';
};

/** Only the `x-` entries of a value; none when it is not a map, such as a joint given as a number. */
export const extensionsOf = (value: unknown): Readonly<Record<string, unknown>> =>
  isMap(value) ? Object.fromEntries(Object.entries(value).filter(([key]) => isExtension(key))) : {};

/** The document without any `x-` key, at every level. */
export const withoutExtensions = <T>(value: T): T => {
  if (Array.isArray(value)) return value.map(withoutExtensions) as T;
  if (!isMap(value)) return value;
  const own = Object.entries(value).filter(([key]) => !isExtension(key));
  return Object.fromEntries(own.map(([key, item]) => [key, withoutExtensions(item)])) as T;
};
