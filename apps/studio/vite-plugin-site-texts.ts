import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import type { Plugin } from 'vite';
import { readPaper } from './design-paper.js';
import { currentLibrary } from './vite-plugin-library.js';

const LLMS_TXT = fileURLToPath(new URL('src/llms.txt', import.meta.url));

/** Puts what the data and the design say in the place of `{{name}}`. A name that nobody knows ends the build. */
const filled = (text: string, file: string): string => {
  const { poses, sheets } = currentLibrary();
  const values: Readonly<Record<string, string>> = { poseCount: String(poses.size), sheetCount: String(sheets.size), paper: readPaper() };
  return text.replace(/\{\{(\w+)\}\}/g, (_, name: string) => {
    const value = values[name];
    if (value === undefined) throw new Error(`${file} asks for {{${name}}}, which vite-plugin-site-texts.ts does not know.`);
    return value;
  });
};

/** Writes the number of bundled asanas and sheets, and the colour of the paper, into the page and into llms.txt, so nobody has to type them. */
export const siteTextsPlugin = (): Plugin => ({
  name: 'asanakit-site-texts',
  transformIndexHtml: (html, { path }) => filled(html, path),
  generateBundle(): void {
    this.emitFile({ type: 'asset', fileName: 'llms.txt', source: filled(readFileSync(LLMS_TXT, 'utf8'), 'llms.txt') });
  },
});
