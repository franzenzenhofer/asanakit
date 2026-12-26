/**
 * The lists of the authoring guide that live in code, written between the markers of `docs/AUTHORING.md`.
 *
 *   npm run docs:update     after every change of a list, a default or a range
 *
 * A block begins with `<!-- generated:name -->` and ends with `<!-- /generated:name -->`. Everything between is
 * written here; the words around it are written by hand. The test only compares.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { bones, cameras, landmarks, muscles, ranges } from './docs-body.js';
import {
  aimFields, cameraFields, drishtis, papers, printSettings, printSwitches, relations, rootFields, styles, tags, words,
} from './docs-format.js';
import { variantsOf, variantTable } from './docs-schema.js';

export const AUTHORING = fileURLToPath(new URL('../docs/AUTHORING.md', import.meta.url));

export const PROP_TYPES = variantsOf('props').map(({ type }) => type);
export const ANNOTATION_TYPES = variantsOf('annotations').map(({ type }) => type);

const BLOCKS: Readonly<Record<string, () => string>> = {
  bones, ranges, landmarks, cameras, muscles, relations, drishtis, styles, papers, tags, words,
  'aim-fields': aimFields,
  'root-fields': rootFields,
  'camera-fields': cameraFields,
  props: () => variantTable('props'),
  annotations: () => variantTable('annotations'),
  'print-settings': printSettings,
  'print-switches': printSwitches,
};

export const BLOCK_NAMES = Object.keys(BLOCKS);

const BLOCK = /<!-- generated:([\w-]+) -->\n([^]*?)<!-- \/generated:\1 -->/g;

export const blocksIn = (document: string): { readonly name: string; readonly text: string }[] =>
  [...document.matchAll(BLOCK)].map(([, name = '', text = '']) => ({ name, text }));

export const writtenDocument = (document: string): string =>
  document.replace(BLOCK, (_, name: string) => {
    const block = BLOCKS[name];
    if (block === undefined) throw new Error(`no block is called "${name}"; there are: ${BLOCK_NAMES.join(', ')}`);
    return `<!-- generated:${name} -->\n\n${block()}\n\n<!-- /generated:${name} -->`;
  });

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  writeFileSync(AUTHORING, writtenDocument(readFileSync(AUTHORING, 'utf8')));
  console.log(`wrote ${AUTHORING}`);
}
