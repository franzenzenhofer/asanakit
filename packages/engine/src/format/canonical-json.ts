import { isMap } from './extensions.js';

/*
 * JSON with exactly one text for one content: RFC 8785, https://www.rfc-editor.org/rfc/rfc8785. It is built on the
 * number and string rules of ECMAScript, so `JSON.stringify` does most of it. The npm packages for it (`canonicalize`,
 * `json-canonicalize`) spend their length on classes, `toJSON` and cycles, which a document of ours cannot hold.
 */

/** Half of a character that needs two UTF-16 units, without its other half. UTF-8 has no bytes for it. */
const LONE_SURROGATE = /\p{Surrogate}/u;

const written = (value: unknown): string => {
  const isBroken = typeof value === 'string' ? LONE_SURROGATE.test(value) : typeof value === 'number' && !Number.isFinite(value);
  if (isBroken) throw new Error(`${typeof value === 'string' ? JSON.stringify(value) : String(value)} has no canonical form`);
  return JSON.stringify(value);
};

/** The canonical text of plain data. `sort` without a rule of its own compares UTF-16 code units, as section 3.2.3 asks. */
export const canonicalJson = (value: unknown): string => {
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(',')}]`;
  if (!isMap(value)) return written(value);
  return `{${Object.keys(value).sort().map((key) => `${written(key)}:${canonicalJson(value[key])}`).join(',')}}`;
};
