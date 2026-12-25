import { z } from 'zod';
import { EXTENSION_PATTERN, isExtension, isMap, isPlainData } from './extensions.js';
import type { Fault, Path, ProblemCode } from './problem.js';

/** One problem for each key, at the path of the key, so that every one of them can be found and mended. */
const reportKeys = (known: ReadonlySet<string>, payload: z.core.ParsePayload): void => {
  const { value } = payload;
  if (!isMap(value)) return;
  const report = (key: string, code: ProblemCode): void => {
    payload.issues.push({ code: 'custom', path: [key], params: { code }, input: value[key], continue: true });
  };
  for (const key of Object.keys(value)) {
    if (known.has(key)) continue;
    if (!isExtension(key)) report(key, 'unknown-key');
    else if (!isPlainData(value[key])) report(key, 'not-finite');
  }
};

/**
 * A map of the format: a key it does not know is an error, and an `x-` key passes with its
 * value untouched. Every map of the format is made with this function.
 *
 * Zod can refuse all unknown keys or let all of them pass, so it lets them pass here and the
 * check sorts them. The check also runs when a value beside them is wrong, or a reader would
 * mend one problem only to be shown the next. The type does not mention the unknown keys:
 * if it did, TypeScript would accept every misspelled name in code.
 */
export const strictMap = <Shape extends z.core.$ZodLooseShape>(shape: Shape): z.ZodObject<Shape> => {
  const known = new Set(Object.keys(shape));
  const check = z.core._check((payload) => reportKeys(known, payload), { when: () => true });
  return z.looseObject(shape).check(check);
};

/** Lets no wrong value of this option pass for a nearly right one. */
const closed = <Option extends z.ZodType>(option: Option): Option =>
  option.check(z.core._check((payload) => { payload.aborted = payload.issues.length > 0; }, { when: () => true }));

/**
 * A choice between maps. Of a wrong value Zod reports only the one option that has nothing but unknown keys against it, and
 * that is not always the one that was meant. Here it reports what is wrong with each, and `meantOption` picks.
 */
export const oneOfMaps = <const Options extends readonly z.ZodType[]>(options: Options): z.ZodUnion<Options> =>
  z.union(options.map(closed) as unknown as Options);

/** A contradiction between two values, which no single schema can see. It carries its data; the sentence is made from it later. */
export const contradiction = (params: Fault, path: Path = []): z.core.$ZodSuperRefineIssue => ({ code: 'custom', params, path: [...path] });

/** The JSON Schema of a schema made of strict maps, with the same rule about unknown keys. */
export const strictJsonSchema = (schema: z.ZodType): Record<string, unknown> => z.toJSONSchema(schema, {
  io: 'input',
  override: ({ jsonSchema }) => {
    if (jsonSchema.type !== 'object') return;
    jsonSchema.additionalProperties = false;
    jsonSchema.patternProperties = { [EXTENSION_PATTERN]: {} };
  },
});
