/**
 * The words the Studio shows when it could not load its typeface, as outlines in that typeface.
 *
 *   npm run font:notice     read the font files and write apps/studio/src/ui/typeface-outlines.ts
 *
 * Without the typeface there is nothing to write these words with, so they ship as drawings.
 * This command is the only thing that writes them; tests/render/font.test.ts makes the same text again and compares.
 */
import { writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import type { Font } from 'fontkit';
import { readFont } from './font-widths.js';

export const OUTLINES_FILE = fileURLToPath(new URL('../apps/studio/src/ui/typeface-outlines.ts', import.meta.url));

/** The line of a label is 22px high at 16px, in the thousandths of the font size that outlines are measured in. */
const LINE = 1375;

/** Where the letters stand in that line: its free room is the same above and below them. */
const baselineOf = (font: Font): number => Math.round((LINE + font.ascent + font.descent) / 2);

const outlineOf = (font: Font, word: string): string => {
  const { glyphs, positions, advanceWidth } = font.layout(word);
  let x = 0;
  const paths = glyphs.map((glyph, index) => {
    const path = glyph.path.scale(1, -1).translate(x, baselineOf(font)).toSVG();
    x += positions[index]?.xAdvance ?? 0;
    return path;
  });
  return `  { word: '${word}', width: ${advanceWidth}, path: '${paths.join('')}' },`;
};

const listOf = (font: Font, words: string): string => words.split(' ').map((word) => outlineOf(font, word)).join('\n');

export const typefaceOutlinesSource = async (): Promise<string> => {
  const [regular, semibold] = await Promise.all(['SourceSans3-Regular.ttf', 'SourceSans3-Semibold.ttf'].map(readFont));
  if (regular === undefined || semibold === undefined) throw new Error('two font files give two fonts');
  return `// Written by \`npm run font:notice\` from the files in packages/engine/fonts. Do not edit.

/** A word as a drawing. Its unit is a thousandth of the font size. */
export interface Outline {
  readonly word: string;
  readonly width: number;
  readonly path: string;
}

/** The height of every drawing: one line. */
export const OUTLINE_HEIGHT = ${LINE};

export const NOTICE: readonly Outline[] = [
${listOf(regular, 'Studio could not load its typeface.')}
];

export const RETRY: readonly Outline[] = [
${listOf(semibold, 'Retry')}
];
`;
};

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const source = await typefaceOutlinesSource();
  await writeFile(OUTLINES_FILE, source);
  console.log(`wrote ${OUTLINES_FILE}, ${(Buffer.byteLength(source) / 1000).toFixed(1)} KB`);
}
