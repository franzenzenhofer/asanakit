/*
 * Says whether a document fits a JSON Schema (draft 2020-12), with exactly the keywords the schemas of the format use. It is for
 * tests alone. A keyword that is not known here is an error as soon as the schema is read, wherever it stands, so nothing of a
 * schema is ever passed over.
 */

type Schema = Readonly<Record<string, unknown>>;
type Check = (value: unknown) => boolean;
type Entries = Readonly<Record<string, unknown>>;

interface Place {
  /** The schema that the keyword stands in: some keywords mean something only together with others. */
  readonly beside: Schema;
  /** Reads a schema that stands further in. */
  readonly read: (schema: unknown) => Check;
  readonly definition: (name: string) => Check;
}

const isMap = (value: unknown): value is Entries => typeof value === 'object' && value !== null && !Array.isArray(value);

const inOrder = (_key: string, value: unknown): unknown =>
  (isMap(value) ? Object.fromEntries(Object.entries(value).sort(([a], [b]) => (a < b ? -1 : 1))) : value);

/** Two values are the same when they say the same as JSON, whatever the order of their keys. */
const said = (value: unknown): string => JSON.stringify(value, inOrder);

const TYPES: Readonly<Record<string, Check>> = {
  null: (value) => value === null,
  boolean: (value) => typeof value === 'boolean',
  string: (value) => typeof value === 'string',
  number: (value) => Number.isFinite(value),
  integer: (value) => Number.isInteger(value),
  array: (value) => Array.isArray(value),
  object: isMap,
};

const typeCheck = (name: string): Check => {
  const check = Object.hasOwn(TYPES, name) ? TYPES[name] : undefined;
  if (check === undefined) throw new Error(`the schema has a type "${name}", which nothing here knows`);
  return check;
};

/** A keyword about one sort of value holds for every other sort. */
const ofNumber = (holds: (value: number) => boolean): Check => (value) => typeof value !== 'number' || holds(value);
const ofText = (holds: (value: string) => boolean): Check => (value) => typeof value !== 'string' || holds(value);
const ofList = (holds: (value: readonly unknown[]) => boolean): Check => (value) => !Array.isArray(value) || holds(value);
const ofMap = (holds: (value: Entries) => boolean): Check => (value) => !isMap(value) || holds(value);

const readAll = (schemas: unknown, { read }: Place): Check[] => (schemas as readonly unknown[]).map(read);

const readFields = (schemas: unknown, { read }: Place): (readonly [string, Check])[] =>
  Object.entries((schemas ?? {}) as Entries).map(([key, schema]) => [key, read(schema)]);

const readPatterns = (schemas: unknown, place: Place): (readonly [RegExp, Check])[] =>
  readFields(schemas, place).map(([pattern, check]) => [new RegExp(pattern, 'u'), check]);

/** For the keys that neither `properties` nor `patternProperties` names. */
const otherKeys = (schema: unknown, { beside, read }: Place): Check => {
  const check = read(schema);
  const named = Object.keys((beside['properties'] ?? {}));
  const patterns = Object.keys((beside['patternProperties'] ?? {}) as Entries).map((pattern) => new RegExp(pattern, 'u'));
  return ofMap((map) => Object.entries(map).every(([key, value]) => named.includes(key) || patterns.some((pattern) => pattern.test(key)) || check(value)));
};

const reference = (name: unknown, { definition }: Place): Check => {
  const found = /^#\/\$defs\/([^/~%]+)$/.exec(String(name))?.[1];
  if (found === undefined) throw new Error(`the schema names "${String(name)}", and only a name in its own $defs is known here`);
  return definition(found);
};

/** `then` alone means nothing, and `if` alone neither, so one without the other is a mistake in the schema. */
const together = ({ beside }: Place): void => {
  if (!('if' in beside && 'then' in beside)) throw new Error('the schema has "if" or "then" without the other');
};

const condition = (schema: unknown, place: Place): Check => {
  together(place);
  const [when, then] = [place.read(schema), place.read(place.beside['then'])];
  return (value) => !when(value) || then(value);
};

const always: Check = () => true;

/** Draft 2020-12 has `format` as a remark that nobody has to check. So the rule itself must be there too, as a pattern. */
const format = (name: unknown, { beside }: Place): Check => {
  if (!('pattern' in beside)) throw new Error(`the schema has the format "${String(name)}" without a pattern that says the same`);
  return always;
};

type Keyword = (says: unknown, place: Place) => Check;

const ABOUT_ALL: Readonly<Record<string, Keyword>> = {
  $ref: reference,
  type: (names) => {
    const checks = [names].flat().map((name) => typeCheck(String(name)));
    return (value) => checks.some((check) => check(value));
  },
  const: (wanted) => (value) => said(value) === said(wanted),
  enum: (choices) => {
    const allowed = (choices as readonly unknown[]).map(said);
    return (value) => allowed.includes(said(value));
  },
  allOf: (schemas, place) => {
    const checks = readAll(schemas, place);
    return (value) => checks.every((check) => check(value));
  },
  anyOf: (schemas, place) => {
    const checks = readAll(schemas, place);
    return (value) => checks.some((check) => check(value));
  },
  oneOf: (schemas, place) => {
    const checks = readAll(schemas, place);
    return (value) => checks.filter((check) => check(value)).length === 1;
  },
  not: (schema, { read }) => {
    const check = read(schema);
    return (value) => !check(value);
  },
  if: condition,
  then: (_schema, place) => {
    together(place);
    return always;
  },
};

/** The two numbers are read by `contains` and mean nothing without it. */
const besideContains: Keyword = (_count, { beside }) => {
  if (!('contains' in beside)) throw new Error('the schema has "minContains" or "maxContains" without "contains"');
  return always;
};

const ABOUT_ONE_SORT: Readonly<Record<string, Keyword>> = {
  minimum: (least) => ofNumber((value) => value >= Number(least)),
  maximum: (most) => ofNumber((value) => value <= Number(most)),
  // Letters are counted as characters of Unicode and not as halves of them.
  minLength: (least) => ofText((value) => [...value].length >= Number(least)),
  pattern: (pattern) => {
    const form = new RegExp(String(pattern), 'u');
    return ofText((value) => form.test(value));
  },
  format,
  minItems: (least) => ofList(({ length }) => length >= Number(least)),
  maxItems: (most) => ofList(({ length }) => length <= Number(most)),
  uniqueItems: (isWanted) => ofList((list) => isWanted !== true || new Set(list.map(said)).size === list.length),
  contains: (schema, { beside, read }) => {
    const check = read(schema);
    const { minContains: least = 1, maxContains: most = Infinity } = beside;
    return ofList((list) => {
      const { length } = list.filter(check);
      return length >= Number(least) && length <= Number(most);
    });
  },
  minContains: besideContains,
  maxContains: besideContains,
  prefixItems: (schemas, place) => {
    const checks = readAll(schemas, place);
    return ofList((list) => checks.every((check, index) => index >= list.length || check(list[index])));
  },
  items: (schema, { beside, read }) => {
    const check = read(schema);
    const first = ((beside['prefixItems'] ?? []) as readonly unknown[]).length;
    return ofList((list) => list.slice(first).every(check));
  },
  required: (keys) => ofMap((map) => (keys as readonly string[]).every((key) => Object.hasOwn(map, key))),
  properties: (schemas, place) => {
    const fields = readFields(schemas, place);
    return ofMap((map) => fields.every(([key, check]) => !Object.hasOwn(map, key) || check(map[key])));
  },
  patternProperties: (schemas, place) => {
    const patterns = readPatterns(schemas, place);
    return ofMap((map) => Object.entries(map).every(([key, value]) => patterns.every(([pattern, check]) => !pattern.test(key) || check(value))));
  },
  additionalProperties: otherKeys,
};

const KEYWORDS: Readonly<Record<string, Keyword>> = { ...ABOUT_ALL, ...ABOUT_ONE_SORT };

/** They say nothing about a document. */
const REMARKS: ReadonlySet<string> = new Set(['$id', 'title', 'description', 'default']);

const DRAFT = 'https://json-schema.org/draft/2020-12/schema';

/** What stands only at the top of a schema. The definitions are read by `checkerOf`. */
const isOfTheTop = (keyword: string, says: unknown): boolean => {
  if (keyword === '$schema' && says !== DRAFT) throw new Error(`the schema is of "${String(says)}", and only draft 2020-12 is known here`);
  return keyword === '$schema' || keyword === '$defs';
};

const checkOf = (keyword: string, place: Place): Check => {
  const meaning = Object.hasOwn(KEYWORDS, keyword) ? KEYWORDS[keyword] : undefined;
  if (meaning === undefined) throw new Error(`the schema says "${keyword}", and nothing here knows what that means`);
  return meaning(place.beside[keyword], place);
};

/** Reads the whole schema first, its definitions too, and gives the question whether a document fits it. */
export const checkerOf = (root: Schema): Check => {
  const definitions = new Map<string, Check>();
  const names = Object.keys((root['$defs'] ?? {}));
  // A definition may name one that is read later, or itself, so it is looked up when a document comes.
  const definition = (name: string): Check => {
    if (!names.includes(name)) throw new Error(`the schema has no definition "${name}"`);
    return (value) => (definitions.get(name) as Check)(value);
  };
  const read = (schema: unknown): Check => {
    if (typeof schema === 'boolean') return () => schema;
    if (!isMap(schema)) throw new Error(`${String(schema)} is no schema`);
    const checks = Object.entries(schema)
      .filter(([keyword, says]) => !REMARKS.has(keyword) && !(schema === root && isOfTheTop(keyword, says)))
      .map(([keyword]) => checkOf(keyword, { beside: schema, read, definition }));
    return (value) => checks.every((check) => check(value));
  };
  for (const [name, schema] of Object.entries((root['$defs'] ?? {}) as Entries)) definitions.set(name, read(schema));
  return read(root);
};
