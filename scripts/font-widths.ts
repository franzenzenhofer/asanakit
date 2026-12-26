/**
 * How wide the letters of the bundled font are, and which characters it has, as a source file of the engine.
 *
 *   npm run font:widths     read the font files and write packages/engine/src/render/font-widths.ts
 *
 * The engine breaks lines and refuses a character that no picture can show without reading a file, so it carries these numbers. This command is the only thing that
 * writes them; tests/render/text.test.ts makes the same text again and compares.
 */
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { FONT } from '@franzenzenhofer/asanakit-engine';
import { create, type Font } from 'fontkit';

export const WIDTHS_FILE = fileURLToPath(new URL('../packages/engine/src/render/font-widths.ts', import.meta.url));

const FONTS = new URL('../packages/engine/fonts/', import.meta.url);

/** Latin script with every accent of Sanskrit, the punctuation around it, and the signs that sheets print. */
const RANGES: readonly (readonly [first: number, last: number])[] = [
  [0x20, 0x7e],
  [0xa0, 0x24f],
  [0x1e00, 0x1eff],
  [0x2010, 0x2027],
  [0x2030, 0x203a],
  [0x25a0, 0x25cf],
];

export const readFont = async (file: string): Promise<Font> => {
  const font = create(await readFile(new URL(file, FONTS)));
  if (!('characterSet' in font)) throw new Error(`${file} holds more than one font`);
  if (font.unitsPerEm !== 1000) throw new Error(`${file} does not measure in thousandths of its size`);
  return font;
};

/** Signs that cannot be seen or told apart in an editor, and signs with a meaning in a string, are written as numbers. */
const asSource = (character: string): string =>
  /[^\P{Z} ]|\p{C}|[\p{Pd}'\\]/u.test(character) && character !== '-'
    ? `\\u${(character.codePointAt(0) ?? 0).toString(16).padStart(4, '0')}`
    : character;

const LINE_LENGTH = 120;

const packLines = (entries: readonly string[]): string[] =>
  entries.reduce<string[]>((lines, entry) => {
    const longer = `${lines.at(-1) ?? ''} ${entry}`;
    return lines.length > 0 && longer.length <= LINE_LENGTH ? [...lines.slice(0, -1), longer] : [...lines, `    ${entry}`];
  }, []);

const linesOf = (font: Font): string[] => {
  const byWidth = new Map<number, string>();
  for (const [first, last] of RANGES) {
    for (let code = first; code <= last; code += 1) {
      if (!font.hasGlyphForCodePoint(code)) continue;
      const width = font.glyphForCodePoint(code).advanceWidth;
      byWidth.set(width, (byWidth.get(width) ?? '') + asSource(String.fromCodePoint(code)));
    }
  }
  return packLines([...byWidth].sort(([a], [b]) => a - b).map(([width, characters]) => `${width}: '${characters}',`));
};

const inHex = (code: number): string => `0x${code.toString(16)}`;

/** The characters of a font as pairs, the first and the last one of each run without a gap. */
const runsOf = (font: Font): string[] => {
  const codes = font.characterSet.toSorted((a, b) => a - b);
  const starts = codes.filter((code, i) => codes[i - 1] !== code - 1);
  const ends = codes.filter((code, i) => codes[i + 1] !== code + 1);
  return packLines(starts.map((first, i) => `[${inHex(first)}, ${inHex(ends[i] as number)}],`));
};

/** One list for all faces: a text must not lose a letter only because it is bold. */
const charactersOf = (fonts: readonly Font[]): string => {
  const [runs, ...others] = fonts.map((font) => runsOf(font).join('\n'));
  if (runs === undefined || others.some((other) => other !== runs)) throw new Error('The faces of the font do not have the same characters');
  return runs.replaceAll(/^ {4}/gm, '  ');
};

export const fontWidthsSource = async (): Promise<string> => {
  const fonts = await Promise.all(FONT.faces.map(({ file }) => readFont(file)));
  const faces = FONT.faces.map(({ file }, i) => [`  '${file}': {`, ...linesOf(fonts[i] as Font), '  },'].join('\n'));
  return `// Written by \`npm run font:widths\` from the files in packages/engine/fonts. Do not edit.

/** For each file of the font: a width in thousandths of the font size, and the characters that are so wide. */
export const FONT_WIDTHS: Readonly<Record<string, Readonly<Record<number, string>>>> = {
${faces.join('\n')}
};

/** Every character that the font has, in each of its faces: the first and the last code of each run. */
export const FONT_CHARACTERS: readonly (readonly [first: number, last: number])[] = [
${charactersOf(fonts)}
];
`;
};

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const source = await fontWidthsSource();
  await writeFile(WIDTHS_FILE, source);
  console.log(`wrote ${WIDTHS_FILE}, ${(Buffer.byteLength(source) / 1000).toFixed(1)} KB`);
}
