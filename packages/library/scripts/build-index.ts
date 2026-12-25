/** Writes dist/index.js: the list of the bundled files with their text, for a browser, a bundler and Node. */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { readFiles } from '../src/read-files.js';

const OUT = fileURLToPath(new URL('../dist/index.js', import.meta.url));

/** The text of the module. The Studio's build puts the same text into its bundle. */
export const indexModule = (files: readonly { readonly path: string; readonly text: string }[]): string =>
  `/** Every bundled file, sorted by path. */\nexport const files = ${JSON.stringify(files, null, 2)};\n`;

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const files = readFiles();
  mkdirSync(dirname(OUT), { recursive: true });
  writeFileSync(OUT, indexModule(files));
  console.log(`built ${OUT} with ${files.length} files`);
}
