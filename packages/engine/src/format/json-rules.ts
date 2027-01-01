/*
 * Rules between two values of one map or list, in the words of JSON Schema. Zod cannot make these from a check of ours, so each stands
 * beside its check and is built from the same table or number. A test runs the same documents through both.
 */

type JsonSchema = Readonly<Record<string, unknown>>;

/** The metadata of a schema: rules that hold together with everything else it says. */
export const jsonRules = (rules: readonly JsonSchema[]): { readonly allOf: readonly JsonSchema[] } => ({ allOf: rules });

/** Not all of these keys in one map. */
export const notTogether = (keys: readonly string[]): JsonSchema => ({ not: { required: keys } });

/** Exactly one of these keys. */
export const exactlyOne = (keys: readonly string[]): JsonSchema => ({ oneOf: keys.map((key) => ({ required: [key] })) });

/** A map that has this key with such a value has to be like that. */
export const whenKey = (key: string, value: JsonSchema, then: JsonSchema): JsonSchema =>
  ({ if: { required: [key], properties: { [key]: value } }, then });

/** At most one text of this form in a list. */
export const onceByPattern = (pattern: string): JsonSchema => ({ contains: { pattern }, minContains: 0, maxContains: 1 });

/** A key that is given, and not as `null`. */
const says = (key: string): JsonSchema => ({ type: 'object', required: [key], properties: { [key]: { not: { type: 'null' } } } });

/** Not the same key in two maps that stand side by side. */
export const notInBoth = (maps: readonly [string, string], key: string): JsonSchema =>
  ({ not: { required: maps, properties: Object.fromEntries(maps.map((map) => [map, says(key)])) } });
