import type { z } from 'zod';
import { allowedBy } from './allowed.js';
import { idsFrom, nearestWords } from './nearest.js';
import type { Allowed, Fault, Path } from './problem.js';
import { defOf, homesOf, meantOption, optionsAt, schemaAt, valueAt } from './schema-walk.js';
import { forbiddenCharacter } from './text.js';
import { FORMAT_VERSION } from './version.js';

/*
 * What the schema library finds, in our own terms. Its issues only say where something is
 * wrong and of which sort it is; what is allowed there is read from the schema itself.
 */

type Issue = z.core.$ZodIssue;

/** A fault and the way to it. */
export type FoundFault = Fault & { readonly path: Path };

/** A document and the schema it is checked with. */
interface Checked {
  readonly schema: z.core.$ZodType;
  readonly document: unknown;
}

/** What is wrong with a value of the wrong sort, or with one that is not there. */
export const mismatch = (received: unknown, allowed: Allowed): Fault => {
  if (received === undefined) return { code: 'missing', allowed };
  if (allowed.what === 'words' && typeof received === 'string') {
    return { code: 'unknown-word', received, allowed, nearest: nearestWords(received, allowed.words) };
  }
  if (typeof received !== 'number' || allowed.what !== 'number') return { code: 'wrong-type', received, allowed };
  return Number.isFinite(received) ? { code: 'not-whole', received, allowed } : { code: 'not-finite' };
};

/** Whether these are the fields of a whole pose, in a file or in a sheet. */
const isPose = (fields: z.core.$ZodShape): boolean => fields['kind']?._zod.values?.has('pose') === true;

const unknownKey = ({ schema, document }: Checked, path: Path): Fault => {
  const [map, key] = [path.slice(0, -1), String(path.at(-1))];
  const def = defOf(schemaAt(schema, document, map));
  const fields = def.type === 'object' ? def.shape : {};
  if (key === 'extends' && isPose(fields)) return { code: 'base-needed' };
  const words = Object.keys(fields);
  // A key that is there already cannot be the one that was meant.
  const free = words.filter((word) => valueAt(document, [...map, word]) === undefined);
  return {
    code: 'unknown-key',
    received: key,
    allowed: { what: 'words', words },
    nearest: nearestWords(key, free),
    belongs: homesOf(schema, document, map, key),
  };
};

const outsideLimits = (received: unknown, allowed: Allowed): Fault => {
  if (Array.isArray(received)) return { code: 'wrong-length', received: received.length, allowed };
  return typeof received === 'number' ? { code: 'out-of-range', received, allowed } : { code: 'no-text' };
};

/** What is wrong with a text that has to have a form: a date, a hash, an id, or characters a picture can hold. */
const wrongForm = (received: string, allowed: Allowed): Fault => {
  if (allowed.what === 'text') return { code: 'character-forbidden', character: forbiddenCharacter(received) };
  if (allowed.what === 'date') return { code: 'not-a-date', received };
  return allowed.what === 'hash' ? { code: 'not-a-hash', received } : { code: 'not-an-id', received, nearest: idsFrom(received) };
};

const isVersion = (schema: z.core.$ZodType): boolean => schema._zod.values?.has(FORMAT_VERSION) === true;

/** What is wrong with a value that has a schema of its own. */
const valueFault = (issue: Issue, schema: z.core.$ZodType, received: unknown): Fault => {
  if (isVersion(schema)) return { code: 'wrong-version', received, allowed: FORMAT_VERSION };
  const allowed = allowedBy(schema);
  switch (issue.code) {
    case 'invalid_type':
    case 'invalid_value':
    case 'invalid_union': return mismatch(received, allowed);
    case 'too_small':
    case 'too_big': return outsideLimits(received, allowed);
    case 'invalid_format': return wrongForm(String(received), allowed);
    default: throw new Error(`no words for a problem of the sort "${issue.code}"`);
  }
};

const faultAt = (checked: Checked, issue: Issue, path: Path): Fault => {
  // Only checks of our own are "custom", and they bring the fault along.
  if (issue.code === 'custom') return issue.params?.['code'] === 'unknown-key' ? unknownKey(checked, path) : issue.params as Fault;
  const received = valueAt(checked.document, path);
  // The type of a prop or an annotation decides which map it is, so it is asked for before there is a schema for it.
  if (issue.code === 'invalid_union' && 'options' in issue && issue.options !== undefined) {
    return mismatch(received, { what: 'words', words: issue.options.map(String) });
  }
  return valueFault(issue, schemaAt(checked.schema, checked.document, path), received);
};

const pathOf = (issue: Issue): Path => issue.path.map((key) => (typeof key === 'number' ? key : String(key)));

/** Of a choice, only what is wrong with the option the author had in mind; the others say nothing useful. */
const faultsOf = (checked: Checked, issue: Issue, base: Path): FoundFault[] => {
  const path = [...base, ...pathOf(issue)];
  if (issue.code === 'invalid_union') {
    const options = issue.errors.length === 0 ? [] : optionsAt(checked.schema, checked.document, path);
    const meant = meantOption(options, valueAt(checked.document, path));
    const inside = issue.errors[options.findIndex((option) => option === meant)];
    if (inside !== undefined) return inside.flatMap((inner) => faultsOf(checked, inner, path));
  }
  return [{ ...faultAt(checked, issue, path), path }];
};

/** Everything the schema library found, each thing once: a number far too large is over two limits. */
export const schemaFaults = (schema: z.core.$ZodType, document: unknown, issues: readonly Issue[]): FoundFault[] => {
  const faults = issues.flatMap((issue) => faultsOf({ schema, document }, issue, []));
  return faults.filter(({ code, path }, index) =>
    faults.findIndex((other) => other.code === code && other.path.join('.') === path.join('.')) === index);
};
