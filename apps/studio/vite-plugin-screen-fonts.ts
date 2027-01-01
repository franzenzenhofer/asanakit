import { readFile } from 'node:fs/promises';
import { basename } from 'node:path';
import type { Plugin } from 'vite';
import { compress } from 'wawoff2';

const ASKED = '.ttf?woff2';

let last: Promise<unknown> = Promise.resolve();

/** One font after the other, each copied at once: wawoff2 answers with a window into its memory, and the next font writes over it. */
const toWoff2 = (file: string): Promise<Uint8Array> => {
  const made = last.then(async () => Uint8Array.from(await compress(await readFile(file))));
  last = made;
  return made;
};

/**
 * `import address from '….ttf?woff2'` is the address of the same font as WOFF2, a third of its size. It is made from the TTF
 * while the Studio is built: of a picture in packages/engine/fonts, so there is one source for the screen, the PNG and the PDF, and of the serif
 * in apps/studio/fonts. The compression leaves every letter as it is, which the licence asks of a file that keeps the name of the font; tests/build.test.ts compares them.
 * While somebody works on the app Vite serves the TTF itself.
 */
export const screenFontsPlugin = (): Plugin => ({
  name: 'asanakit-screen-fonts',
  apply: 'build',
  enforce: 'pre',
  async load(id): Promise<string | null> {
    if (!id.endsWith(ASKED)) return null;
    const file = id.slice(0, -'?woff2'.length);
    const name = basename(file, '.ttf');
    const asset = this.emitFile({ type: 'asset', name: `${name}.woff2`, source: await toWoff2(file) });
    return `export default import.meta.ROLLUP_FILE_URL_${asset};`;
  },
});
