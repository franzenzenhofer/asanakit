/** The faces of the bundled font: which one a text asks for, and whether it has every character. */
import { FONT, type FontFace } from '@franzenzenhofer/asanakit-engine';
import { create, type Font } from 'fontkit';
import type { ReadFont } from './options.js';
import { numberOf, type SvgElement, wordOf } from './svg-tree.js';

/** The bytes of the faces, by the names of their files. */
export type Faces = ReadonlyMap<string, Uint8Array>;

export const faceOf = (element: SvgElement): FontFace => {
  const { text, attributes: { 'font-family': family = 'none' } } = element;
  if (family !== FONT.cssFamily) throw new Error(`The PDF has the font ${FONT.cssFamily} and no other, but "${text}" asks for ${family}`);
  const weight = numberOf(element, 'font-weight', 400);
  const style = wordOf(element, 'font-style', ['normal', 'italic']);
  const face = FONT.faces.find((known) => known.weight === weight && known.style === style);
  if (face !== undefined) return face;
  throw new Error(`The font ${FONT.family} has no face of weight ${weight}, ${style}, for "${text}"`);
};

/** Also for a character that nobody can see. */
const nameOf = (character: string): string =>
  `"${character}" (U+${(character.codePointAt(0) ?? 0).toString(16).toUpperCase().padStart(4, '0')})`;

const openFont = (file: string, bytes: Uint8Array): Font => {
  let font;
  try {
    font = create(bytes);
  } catch (cause) {
    throw new Error(`What was read for ${file} is not a font`, { cause });
  }
  if ('hasGlyphForCodePoint' in font && `${font.postscriptName}.ttf` === file) return font;
  throw new Error(`What was read for ${file} is another font`);
};

const checkCharacters = (file: string, font: Font, texts: readonly string[]): void => {
  for (const text of texts) {
    const missing = [...text].find((character) => !font.hasGlyphForCodePoint(character.codePointAt(0) ?? 0));
    if (missing !== undefined) throw new Error(`The font ${file} has no character ${nameOf(missing)}, which is in "${text}"`);
  }
};

/** Reads the faces that these texts ask for. A character that its face lacks is an error: a reader would see an empty box. */
export const readFaces = async (elements: readonly SvgElement[], readFont: ReadFont): Promise<Faces> => {
  const needed = [...new Set(elements.map(faceOf))];
  const read = needed.map(async (face) => {
    const bytes = await readFont(face.file);
    checkCharacters(face.file, openFont(face.file, bytes), elements.filter((element) => faceOf(element) === face).map(({ text }) => text));
    return [face.file, bytes] as const;
  });
  return new Map(await Promise.all(read));
};
