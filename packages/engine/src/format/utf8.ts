import { FormatError, problemOf } from './errors.js';
import type { Place } from './problem.js';

/** The part of the web platform used here. Browsers, Workers and Node have it under the same names. */
declare const TextDecoder: new (label: 'utf-8', options: { readonly ignoreBOM: true }) => { decode(bytes: Uint8Array): string };
declare const TextEncoder: new () => { encode(text: string): Uint8Array };

/** With every byte that means nothing as the sign U+FFFD. A mark at the start of the file is kept: it is a character. */
const decode = (bytes: Uint8Array): string => new TextDecoder('utf-8', { ignoreBOM: true }).decode(bytes);

const placeAfter = (text: string): Place => {
  const lines = text.split('\n');
  return { path: [], line: lines.length, column: (lines.at(-1)?.length ?? 0) + 1 };
};

/**
 * The text of a file. A document is UTF-8, and what is none is an error with its place: every other reader puts a sign for
 * the letter it cannot read, and the name of an asana is another one then.
 */
export const textOfFile = (bytes: Uint8Array, name: string): string => {
  const text = decode(bytes);
  // Only what was read without loss is written with the same bytes.
  const again = new TextEncoder().encode(text);
  const wrong = again.findIndex((byte, index) => byte !== bytes[index]);
  if (wrong === -1) return text;
  throw new FormatError(name, [problemOf({ code: 'not-utf-8' }, placeAfter(decode(bytes.subarray(0, wrong))))]);
};
