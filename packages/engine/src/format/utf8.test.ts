import { expect, test } from 'vitest';
import { FormatError, textOfFile } from './index.js';

const bytesOf = (text: string): Uint8Array => Uint8Array.from(text, (character) => character.charCodeAt(0));

test.each(['', 'name: Tree\n', '\ufeffname: Vṛkṣāsana 🧘🏽‍♀️\r\n', 'a sign that somebody wrote: \ufffd'])('a text comes back as it is: %j', (text) => {
  expect(textOfFile(new TextEncoder().encode(text), 'a file')).toBe(text);
});

test.each([
  ['a byte of another encoding', 'id: a\nname: "A\xffB"\n', 2, 9],
  ['the same after letters of several bytes', 'id: a\r\nname: \xc4\x81\xf0\x9f\xa7\x98\xe4sana\n', 2, 10],
  ['half of a letter at the end of a line', 'name: \xe1\xb9\nid: a\n', 1, 7],
  ['half of a letter at the end of the file', 'name: Tree\xe1\xb9', 1, 11],
  ['UTF-16', '\xff\xfea\0', 1, 1],
])('%s is an error with its place', (_what, text, line, column) => {
  const read = (): string => textOfFile(bytesOf(text), 'a file');
  expect(read).toThrow(FormatError);
  expect(read).toThrow(`a file: 1 problem(s)\n  - line ${line}, column ${column}: this character is not UTF-8; save the file again as UTF-8`);
});
